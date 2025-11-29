const crypto = require('crypto');

function hash(key) {
    return crypto.createHash('sha1').update(String(key)).digest('hex');
}

class Hashring {
    constructor(nodeIds) {
        this.hashes = nodeIds.map(nodeId => ({nodeId, hash: hash(nodeId)})).sort((a, b) => a.hash.localeCompare(b.hash));
    }

    getNode(key) {
        console.error(`hashring: getting node for key ${key}`);
        const h = hash(key);
        if (h > this.hashes.at(-1).hash) {
            console.error(`hashring: node for key ${key} is greater than the last hash, returning first node ${this.hashes[0].nodeId}`);
            return this.hashes[0].nodeId;
        }

        console.error(`hashring: binary search for node for key ${key} in hashes ${this.hashes.map(h => h.hash).join(', ')}`);
        let left = 0;
        let right = this.hashes.length - 1;
        while (left !== right) {
            console.error(`hashring: binary search for node for key ${key} in hashes ${this.hashes.map(h => h.hash).join(', ')}: left ${left}, right ${right}`);
            let mid = Math.floor((left + right) / 2);
            if (h <= this.hashes[mid].hash) {
                right = mid;
            } else {
                left = mid + 1;
            }
        }
        console.error(`hashring: node for key ${key} is ${this.hashes[left].nodeId}`);
        return this.hashes[left].nodeId;
    }
}

module.exports = Hashring;