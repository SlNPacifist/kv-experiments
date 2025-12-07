const crypto = require('crypto');

function hash(key) {
    return crypto.createHash('sha1').update(String(key)).digest('hex');
}

class Hashring {
    constructor(nodeIds, virtualNodeMultiplicator = 100) {
        this.hashes = nodeIds
            .flatMap(nodeId =>
                new Array(virtualNodeMultiplicator)
                    .fill(nodeId)
                    .map((nodeId, i) => ({nodeId, hash: hash(`${nodeId}_${i}`)}))
            )
            .sort((a, b) => a.hash.localeCompare(b.hash));
    }

    getNode(key) {
        const h = hash(key);
        if (h > this.hashes.at(-1).hash) {
            return this.hashes[0].nodeId;
        }

        let left = 0;
        let right = this.hashes.length - 1;
        while (left !== right) {
            let mid = Math.floor((left + right) / 2);
            if (h <= this.hashes[mid].hash) {
                right = mid;
            } else {
                left = mid + 1;
            }
        }
        return this.hashes[left].nodeId;
    }
}

module.exports = Hashring;