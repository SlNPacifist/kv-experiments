#!/usr/bin/env node

const initCoordinator = require('./coordinator.js');
const initStore = require('./store.js');

const coordinatorsCount = 2;

const node = require('../node.js');
node.on('init', (req) => {
    console.error('node id is', node.nodeId());
    console.error('node ids are', node.nodeIds());
    const coordinators = node.nodeIds().slice(0, coordinatorsCount);
    const stores = node.nodeIds().slice(coordinatorsCount);
    if (coordinators.includes(node.nodeId())) {
        initCoordinator(node, stores);
    } else {
        initStore(node, coordinators[stores.indexOf(node.nodeId()) % coordinatorsCount]);
    }
});
node.main();
