const departmentModel = require('../models/departmentModel');

async function getDepartments(_req, res, next) {
  try {
    const departments = await departmentModel.listAll();
    return res.status(200).json({
      success: true,
      count: departments.length,
      data: departments
    });
  } catch (err) {
    return next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const { name, code, description, contact_email, head_name } = req.body;
    const dept = await departmentModel.createDepartment({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description ? description.trim() : null,
      contactEmail: contact_email ? contact_email.trim() : null,
      headName: head_name ? head_name.trim() : null
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data: dept
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Department with this name or code already exists.'
      });
    }
    return next(err);
  }
}

module.exports = {
  getDepartments,
  createDepartment
};
