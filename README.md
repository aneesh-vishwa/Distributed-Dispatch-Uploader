<p align="center">
  <h1 align="center">RESILIO: DISTRIBUTED RESUMABLE FILE TRANSFER</h1>
  <p align="center"><em>Achieving fault-tolerant, scalable transfer of massive files over unreliable networks</em></p>
  <p align="center">
    <img src="https://img.shields.io/badge/last%20commit-today-brightgreen" />
    <img src="https://img.shields.io/badge/architecture-distributed-blue" />
    <img src="https://img.shields.io/badge/status-functional-brightgreen" />
  </p>
  <p align="center"><strong>Built with the tools and technologies:</strong></p>
  <p align="center">
    <img src="https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white" />
    <img src="https://img.shields.io/badge/Express-black?logo=express&logoColor=white" />
    <img src="https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB" />
    <img src="https://img.shields.io/badge/Redis-red?logo=redis&logoColor=white" />
    <img src="https://img.shields.io/badge/Axios-5a29e4?logo=axios&logoColor=white" />
    <img src="https://img.shields.io/badge/MD5%20Hashing-FFC107" />
    <img src="https://img.shields.io/badge/npm-red?logo=npm&logoColor=white" />
    <img src="https://img.shields.io/badge/Winston-orange?logo=winston&logoColor=white" />
    <img src="https://img.shields.io/badge/fs--extra-blue" />
    <img src="https://img.shields.io/badge/JavaScript-yellow?logo=javascript&logoColor=white" />
  </p>
</p>

---

# Overview

A robust, scalable, and fault-tolerant file transfer system designed to handle multi-gigabyte uploads across unstable networks. This project demonstrates best practices in distributed system design, including asynchronous task queuing, stream processing, and atomic data handling. It effectively solves the problem of failed monolithic uploads by utilizing chunking and stateful resumption protocols.

---

## Features

- **Resumable Uploads**: Uses a client-server handshake (`/verify`) to track partially uploaded files, allowing users to resume transfers exactly where they left off after network failures.
- **Distributed Task Queuing**: Decouples the resource-intensive file merging process from the API using a **Redis** message queue and a dedicated **Worker Service**.
- **Data Integrity (Checksums)**: Implements MD5 checksum verification for every individual chunk on both client and server to guarantee zero data corruption.
- **Memory Efficiency**: Utilizes Node.js streams (`req.pipe`) to handle massive files without loading them into RAM, preventing memory leaks.
- **Deduplication (Instant Upload)**: Checks file hashes before transmission; if the file exists on the server, the upload completes instantly.
- **User Controls**: Provides "Pause" and "Cancel" functionality via `AbortController` and server-side cleanup endpoints.
- **Horizontal Scalability**: Stateless API design allows for multiple server instances behind a load balancer.

---

## Performance & Scalability

This system is engineered for high throughput and reliability, handling resource constraints effectively:

- **Upload Concurrency:**
  - The API Server is non-blocking and stream-based. It can handle hundreds of concurrent chunk uploads without CPU spikes, as it purely pipes data to the disk.
- **Merge Throughput:**
  - The merge operation is asynchronous. The API responds with `202 Accepted` immediately, offloading the I/O-heavy assembly to background workers.
- **Fault Tolerance:**
  - **100% Resilience** to network drops. The system retains partial state indefinitely until resumed or cancelled.
- **Storage Optimization:**
  - Deduplication logic prevents redundant storage of identical files, significantly reducing disk usage for popular files.
- **Observability:**
  - Winston logging tracks every chunk verification, merge status, and error state for debugging distributed processes.

---

## Installation

### Prerequisites
- [Node.js](https://nodejs.org/) (LTS recommended)
- [Redis](https://redis.io/) (Must be running locally or accessible via network)
- [npm](https://www.npmjs.com/)

### Clone the Repository
```sh
git clone [https://github.com/your-repo/Resilio-Distributed-Uploader.git](https://github.com/your-repo/Resilio-Distributed-Uploader.git)
cd Resilio-Distributed-Uploader
