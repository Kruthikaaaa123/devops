const express = require('express');
const locationController = require('../controllers/locationController');

const router = express.Router();

router.get('/', locationController.getLocations);
router.get('/:identifier', locationController.getLocationByIdentifier);

module.exports = router;
