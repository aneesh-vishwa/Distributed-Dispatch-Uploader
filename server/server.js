// server/server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const crypto = require('crypto');
const Redis = require('ioredis'); // <-- NEW IMPORT
const logger = require('./logger'); 
const StorageService = require('./storageService'); 

const app = express();
app.use(cors());
app.use(bodyParser.json()); 

// Redis Publisher Setup
const publisher = new Redis(); 
const queueName = 'merge_jobs'; 

// ------------------------------------------------------
// ENDPOINT 1: VERIFY (No Change to Logic)
// ------------------------------------------------------
app.post('/verify', async (req, res) => {
    const { fileHash, fileName } = req.body;

    if (await StorageService.finalFileExists(fileHash, fileName)) {
        logger.info(`[VERIFY] Deduplicated file found for hash: ${fileHash}`);
        return res.json({ status: 'complete', message: 'File already exists.' });
    }

    const uploadedChunks = await StorageService.getUploadedChunkIndexes(fileHash);
    
    if (uploadedChunks.length > 0) {
        logger.info(`[VERIFY] Resuming upload for ${fileHash}. Chunks found: ${uploadedChunks.length}`);
        return res.json({ status: 'partial', uploadedChunks: uploadedChunks });
    }

    res.json({ status: 'new', uploadedChunks: [] });
});


// ------------------------------------------------------
// ENDPOINT 2: UPLOAD CHUNK (Using Abstraction)
// ------------------------------------------------------
app.post('/upload-chunk', async (req, res) => {
    try {
        const { fileHash, chunkIndex, chunkMd5 } = req.query; 

        if (!fileHash || !chunkIndex || !chunkMd5) {
            return res.status(400).send('Missing upload metadata.');
        }

        const writeStream = StorageService.getChunkWriteStream(fileHash, chunkIndex);
        const hash = crypto.createHash('md5');

        req.on('data', (data) => {
            hash.update(data);
        });
        
        req.pipe(writeStream); 

        writeStream.on('finish', async () => {
            const serverMd5 = hash.digest('hex');
            
            if (serverMd5 !== chunkMd5) {
                // If checksum fails, delete the corrupt chunk
                await StorageService.deleteTempChunks(fileHash); 
                logger.error(`[CHUNK ERROR] Hash mismatch for ${fileHash} index ${chunkIndex}.`);
                return res.status(400).send('Checksum mismatch. Chunk corrupt.');
            }

            logger.debug(`[CHUNK OK] Chunk ${chunkIndex} verified and saved for ${fileHash}`);
            res.status(200).send('Chunk uploaded and verified');
        });

        writeStream.on('error', (err) => {
            logger.error(`[STREAM ERROR] Failed writing chunk ${chunkIndex} for ${fileHash}: ${err.message}`);
            res.status(500).send('Write stream error');
        });

    } catch (error) {
        logger.error(`[SERVER ERROR] Exception in /upload-chunk: ${error.message}`);
        res.status(500).send('Internal Server Error');
    }
});


// ------------------------------------------------------
// ENDPOINT 3: MERGE (QUEUE DISPATCHER)
// ------------------------------------------------------
app.post('/merge', async (req, res) => {
    const { fileHash, fileName, totalChunks } = req.body;

    const jobData = { fileHash, fileName, totalChunks };

    try {
        // 1. Publish the job to the Redis queue
        await publisher.publish(queueName, JSON.stringify(jobData));

        logger.info(`[MERGE DISPATCH] Job queued for ${fileHash}. Responding 202.`);

        // 2. Respond immediately (API is non-blocking)
        res.status(202).json({
            status: 'accepted',
            message: 'Merge job accepted and queued for background processing.'
        });

    } catch (error) {
        logger.error(`[MERGE DISPATCH ERROR] Failed to queue job: ${error.message}`);
        res.status(500).send(`Failed to queue merge job.`);
    }
});

// ------------------------------------------------------
// ENDPOINT 4: CANCEL UPLOAD 
// ------------------------------------------------------
app.post('/cancel/:fileHash', async (req, res) => {
    const { fileHash } = req.params;

    try {
        await StorageService.deleteTempChunks(fileHash); 
        logger.warn(`[CANCEL] Successfully removed temporary files for hash: ${fileHash}`);
        return res.status(200).send('Upload cancelled and temporary files removed.');
    } catch (error) {
        logger.error(`[CANCEL ERROR] Failed to remove temp directory for hash ${fileHash}: ${error.message}`);
        res.status(500).send('Failed to clean up temporary files.');
    }
});

const PORT = 4000;
app.listen(PORT, () => {
    logger.info(`API Server running on http://localhost:${PORT}`);
});