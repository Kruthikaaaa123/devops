const locationModel = require('../models/locationModel');

async function getLocations(_req, res, next) {
  try {
    const locations = await locationModel.listAll();
    return res.status(200).json({
      success: true,
      count: locations.length,
      data: locations
    });
  } catch (err) {
    return next(err);
  }
}

async function getLocationByIdentifier(req, res, next) {
  try {
    const loc = await locationModel.findBySlugOrCode(req.params.identifier.trim());
    if (!loc) {
      return res.status(404).json({
        success: false,
        message: 'Campus location not found.'
      });
    }
    return res.status(200).json({
      success: true,
      data: loc
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getLocations,
  getLocationByIdentifier
};
