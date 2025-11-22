#!/usr/bin/env node

const COORDINATORS = 1;
const initCoordinator = require('./coordinator.js');
const initStore = require('./store.js');

const node = require('../node.js');
node.on('init', (req) => {
    console.error('node id is', node.nodeId());
    console.error('node ids are', node.nodeIds());
    const coordinators = node.nodeIds().slice(0, COORDINATORS);
    const stores = node.nodeIds().slice(COORDINATORS);
    if (coordinators.includes(node.nodeId())) {
        initCoordinator(node, stores);
    } else {
        initStore(node, coordinators[stores.indexOf(node.nodeId()) % COORDINATORS]);
    }
});
node.main();
