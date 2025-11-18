// server/storageService.js
const fs = require('fs-extra');
const path = require('path');
const logger = require('./logger');

const TEMP_DIR = path.join(__dirname, 'temp_uploads');
const STORAGE_DIR = path.join(__dirname, 'final_storage');

fs.ensureDirSync(TEMP_DIR);
fs.ensureDirSync(STORAGE_DIR);

const StorageService = {
    // --- Chunk Operations ---
    async getUploadedChunkIndexes(fileHash) {
        const chunkDir = path.join(TEMP_DIR, fileHash);
        if (!(await fs.pathExists(chunkDir))) return [];
        
        return (await fs.readdir(chunkDir))
            .map(name => parseInt(name))
            .filter(name => !isNaN(name));
    },

    getChunkWriteStream(fileHash, chunkIndex) {
        const chunkPath = path.join(TEMP_DIR, fileHash, chunkIndex.toString());
        fs.ensureDirSync(path.join(TEMP_DIR, fileHash)); 
        return fs.createWriteStream(chunkPath);
    },
    
    // --- Final File Operations ---
    async finalFileExists(fileHash, fileName) {
        const finalPath = path.join(STORAGE_DIR, `${fileHash}${path.extname(fileName)}`);
        return fs.pathExists(finalPath);
    },

    // --- NEW MERGE LOGIC: Only performs I/O, cleanup handled externally (by worker) ---
    async mergeChunks(fileHash, finalPath, totalChunks) {
        const chunkDir = path.join(TEMP_DIR, fileHash);
        const writeStream = fs.createWriteStream(finalPath);
        
        logger.info(`Starting merge for ${fileHash} into ${finalPath}`);

        for (let i = 0; i < totalChunks; i++) {
            const chunkPath = path.join(chunkDir, i.toString());
            // Use streams for reading/writing if memory is a concern, but buffer read is simpler for atomicity/order here.
            if (!fs.existsSync(chunkPath)) {
                throw new Error(`Merge failed: Missing chunk ${i}`);
            }
            const chunkBuffer = await fs.readFile(chunkPath);
            writeStream.write(chunkBuffer);
        }

        writeStream.end();
        
        return new Promise((resolve, reject) => {
            writeStream.on('finish', () => resolve(true));
            writeStream.on('error', (err) => {
                logger.error(`Merge stream error for ${fileHash}: ${err.message}`);
                reject(err);
            });
        });
    },

    // --- Cleanup Operations ---
    async deleteTempChunks(fileHash) {
        return fs.remove(path.join(TEMP_DIR, fileHash));
    }
};

module.exports = StorageService;