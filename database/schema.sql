-- CampusGuard MySQL Database Schema
-- Compatible with MySQL 8.0+ Community Edition

CREATE DATABASE IF NOT EXISTS campusguard
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campusguard;

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS departments (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description VARCHAR(255) NULL,
    contact_email VARCHAR(150) NULL,
    head_name VARCHAR(100) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_departments_name (name),
    UNIQUE KEY uk_departments_code (code)
) ENGINE=InnoDB;

-- 2. Users Table (students, faculty, admins)
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'faculty', 'admin') NOT NULL DEFAULT 'student',
    department_id INT UNSIGNED NULL,
    phone VARCHAR(25) NULL,
    campus_id_number VARCHAR(50) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_users_email (email),
    INDEX idx_users_role (role),
    INDEX idx_users_department (department_id),
    CONSTRAINT fk_users_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. Staff Table (maintenance / support / department personnel)
CREATE TABLE IF NOT EXISTS staff (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(25) NULL,
    department_id INT UNSIGNED NOT NULL,
    designation VARCHAR(100) NOT NULL,
    specialization VARCHAR(150) NULL,
    is_available TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_staff_email (email),
    INDEX idx_staff_department (department_id),
    INDEX idx_staff_available (is_available),
    CONSTRAINT fk_staff_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT fk_staff_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Campus Locations Table (QR-coded zones)
CREATE TABLE IF NOT EXISTS campus_locations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    code VARCHAR(40) NOT NULL,
    building VARCHAR(100) NOT NULL,
    floor VARCHAR(40) NULL,
    qr_slug VARCHAR(100) NOT NULL,
    description VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_locations_code (code),
    UNIQUE KEY uk_locations_qr_slug (qr_slug),
    INDEX idx_locations_building (building)
) ENGINE=InnoDB;

-- 5. Incidents Table
CREATE TABLE IF NOT EXISTS incidents (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    complaint_code VARCHAR(32) NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    category ENUM(
        'IT & Network',
        'Electrical',
        'Plumbing',
        'Infrastructure',
        'Safety & Security',
        'Cleanliness',
        'Equipment',
        'Other'
    ) NOT NULL DEFAULT 'Other',
    priority ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
    status ENUM('Pending', 'In Progress', 'Resolved', 'Rejected') NOT NULL DEFAULT 'Pending',
    location_id INT UNSIGNED NULL,
    location_text VARCHAR(150) NULL,
    reporter_id INT UNSIGNED NOT NULL,
    department_id INT UNSIGNED NULL,
    assigned_staff_id INT UNSIGNED NULL,
    image_path VARCHAR(255) NULL,
    resolution_notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uk_incidents_complaint_code (complaint_code),
    INDEX idx_incidents_status (status),
    INDEX idx_incidents_category (category),
    INDEX idx_incidents_priority (priority),
    INDEX idx_incidents_reporter (reporter_id),
    INDEX idx_incidents_department (department_id),
    INDEX idx_incidents_location (location_id),
    INDEX idx_incidents_created_at (created_at),
    CONSTRAINT fk_incidents_location
        FOREIGN KEY (location_id) REFERENCES campus_locations(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT fk_incidents_reporter
        FOREIGN KEY (reporter_id) REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_incidents_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT fk_incidents_staff
        FOREIGN KEY (assigned_staff_id) REFERENCES staff(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Incident Updates Table (audit trail & comments)
CREATE TABLE IF NOT EXISTS incident_updates (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id INT UNSIGNED NOT NULL,
    updated_by INT UNSIGNED NOT NULL,
    old_status ENUM('Pending', 'In Progress', 'Resolved', 'Rejected') NULL,
    new_status ENUM('Pending', 'In Progress', 'Resolved', 'Rejected') NOT NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_updates_incident (incident_id),
    INDEX idx_updates_created_at (created_at),
    CONSTRAINT fk_updates_incident
        FOREIGN KEY (incident_id) REFERENCES incidents(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_updates_user
        FOREIGN KEY (updated_by) REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;
