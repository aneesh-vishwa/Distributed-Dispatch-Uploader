// server/workerService.js
const Redis = require('ioredis');
const path = require('path');
const logger = require('./logger');
const StorageService = require('./storageService'); 

// Constants
const queueName = 'merge_jobs';
const STORAGE_DIR = path.join(__dirname, 'final_storage'); 

// Connect to Redis as a subscriber
const subscriber = new Redis();

// Start the queue listener
subscriber.subscribe(queueName, (err, count) => {
    if (err) {
        logger.error(`[WORKER] Failed to subscribe to Redis: ${err.message}`);
        return;
    }
    logger.info(`[WORKER] Listening for merge jobs on ${queueName}...`);
});

// Process incoming messages
subscriber.on('message', async (channel, message) => {
    if (channel !== queueName) return;

    logger.info(`[WORKER] Received job from queue.`);
    let job;
    try {
        job = JSON.parse(message);
    } catch (e) {
        logger.error(`[WORKER] Failed to parse message: ${message}`);
        return;
    }

    const { fileHash, fileName, totalChunks } = job;
    const finalPath = path.join(STORAGE_DIR, `${fileHash}${path.extname(fileName)}`);

    try {
        // 1. Execute the I/O intensive merge operation
        await StorageService.mergeChunks(fileHash, finalPath, totalChunks);

        // 2. Perform cleanup (Deletion is worker's responsibility)
        await StorageService.deleteTempChunks(fileHash); 
        
        logger.info(`[WORKER SUCCESS] Merged and cleaned up: ${fileName} (${fileHash})`);

    } catch (error) {
        logger.error(`[WORKER ERROR] Failed to process merge job for ${fileHash}: ${error.message}`);
        // In a production system, you would implement error reporting and retry logic here
    }
});