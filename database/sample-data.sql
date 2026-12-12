-- CampusGuard Sample Seed Data
-- Run after schema.sql
-- Demo User Credentials (for local development and faculty demonstration ONLY):
--   Student: student@campus.edu / Student@123
--   Faculty: faculty@campus.edu / Faculty@123
--   Admin:   admin@campus.edu   / Admin@123

USE campusguard;

-- 1. Departments
INSERT INTO departments (name, code, description, contact_email, head_name) VALUES
('IT & Network Support', 'IT', 'Campus Wi-Fi, projectors, lab workstations, and network infrastructure', 'it-support@campus.edu', 'Dr. Vikram Mehta'),
('Electrical & HVAC', 'ELEC', 'Power distribution, lighting, fans, and air conditioning maintenance', 'electrical@campus.edu', 'Eng. Suresh Kulkarni'),
('Civil & Infrastructure', 'CIVIL', 'Building repairs, furniture, doors, windows, and plumbing', 'infrastructure@campus.edu', 'Eng. Meera Deshmukh'),
('Campus Security & Safety', 'SEC', 'Access control, CCTV, parking safety, and emergency hazards', 'security@campus.edu', 'Capt. Rajendra Singh'),
('Housekeeping & Sanitation', 'SAN', 'Campus cleanliness, washrooms, and waste management', 'sanitation@campus.edu', 'Anita Joshi')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 2. Campus Locations (for QRCode.js location URLs)
INSERT INTO campus_locations (name, code, building, floor, qr_slug, description) VALUES
('Computer Science Lab', 'CS-LAB-01', 'Academic Block A', '2nd Floor', 'computer-science-lab', 'Main Computer Science Programming & Systems Lab'),
('Computer Lab', 'COMP-LAB-02', 'Academic Block B', '1st Floor', 'computer-lab', 'General Purpose Computing & CAD Lab'),
('Library', 'LIB-01', 'Central Knowledge Center', 'Ground & 1st Floor', 'library', 'Central Campus Library and Reading Hall'),
('Classroom', 'CLS-104', 'Academic Block A', '1st Floor', 'classroom', 'Smart Lecture Classroom 104'),
('Laboratory', 'SCI-LAB-01', 'Science & Engineering Wing', '3rd Floor', 'laboratory', 'Electronics & Physics Instrumentation Laboratory'),
('Parking Area', 'PARK-01', 'North Gate Zone', 'Ground', 'parking-area', 'Student & Faculty Two-Wheeler / Four-Wheeler Parking'),
('Canteen', 'CANTEEN-01', 'Student Activity Center', 'Ground Floor', 'canteen', 'Main Campus Cafeteria & Dining Area')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 3. Sample Users (bcrypt hashes generated via bcryptjs)
INSERT INTO users (name, email, password_hash, role, department_id, phone, campus_id_number, is_active) VALUES
('System Administrator', 'admin@campus.edu', '$2a$10$xqw0WPMD71Dm9.gJdzQ40u7EsqwfQQwsN7AHYmEjMHpHXHeHwmKYe', 'admin', NULL, '9800000001', 'ADM-001', 1),
('Priya Nair', 'student@campus.edu', '$2a$10$VXapJML5C.tZoB8d7FHwV.4uHfrmlkdC6EVMW8JVNzHEyN4b0fjvS', 'student', 1, '9800000002', 'STU-2026-042', 1),
('Dr. Kavita Rao', 'faculty@campus.edu', '$2a$10$61ujOHEr0gl17t9XsQdNye5vc6Qx8tVPkN6JaW32.C7V6ePJ5T.9G', 'faculty', 1, '9800000003', 'FAC-2026-011', 1),
('Rohan Patil', 'rohan.student@campus.edu', '$2a$10$VXapJML5C.tZoB8d7FHwV.4uHfrmlkdC6EVMW8JVNzHEyN4b0fjvS', 'student', 2, '9800000004', 'STU-2026-089', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 4. Maintenance / Support Staff
INSERT INTO staff (name, email, phone, department_id, designation, specialization, is_available) VALUES
('Ramesh Verma', 'ramesh.it@campus.edu', '9811110001', 1, 'Senior Network Technician', 'Wi-Fi, Switches & Lab Systems', 1),
('Deepak Sharma', 'deepak.elec@campus.edu', '9811110002', 2, 'Lead Electrician', 'HVAC, Projectors & Power Backup', 1),
('Sunil Pawar', 'sunil.civil@campus.edu', '9811110003', 3, 'Maintenance Supervisor', 'Plumbing & Carpentry', 1),
('Kiran Mane', 'kiran.sec@campus.edu', '9811110004', 4, 'Campus Safety Officer', 'CCTV & Parking Security', 1),
('Lakshmi Devi', 'lakshmi.san@campus.edu', '9811110005', 5, 'Sanitation Coordinator', 'Campus Hygiene & Housekeeping', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 5. Sample Incidents
INSERT INTO incidents (complaint_code, title, description, category, priority, status, location_id, location_text, reporter_id, department_id, assigned_staff_id, resolution_notes, resolved_at)
VALUES
(
  'CG-2026-1001',
  'Lab Wi-Fi router disconnecting frequently',
  'Workstations in row 2 and row 3 lose internet connectivity every 15 minutes during lab sessions.',
  'IT & Network',
  'High',
  'In Progress',
  (SELECT id FROM campus_locations WHERE code = 'CS-LAB-01' LIMIT 1),
  'Row 2, Systems 12-18',
  (SELECT id FROM users WHERE email = 'student@campus.edu' LIMIT 1),
  (SELECT id FROM departments WHERE code = 'IT' LIMIT 1),
  (SELECT id FROM staff WHERE email = 'ramesh.it@campus.edu' LIMIT 1),
  'Access point firmware update scheduled and cable port inspection underway.',
  NULL
),
(
  'CG-2026-1002',
  'Library AC unit leaking water near study desks',
  'Water is dripping from the ceiling duct above the quiet reading section on the 1st floor.',
  'Electrical',
  'Medium',
  'Pending',
  (SELECT id FROM campus_locations WHERE code = 'LIB-01' LIMIT 1),
  '1st Floor Quiet Reading Zone',
  (SELECT id FROM users WHERE email = 'student@campus.edu' LIMIT 1),
  NULL,
  NULL,
  NULL,
  NULL
),
(
  'CG-2026-1003',
  'Broken street light pole near North Parking',
  'One of the main LED floodlights near the two-wheeler parking exit is not working after 6 PM.',
  'Safety & Security',
  'High',
  'Resolved',
  (SELECT id FROM campus_locations WHERE code = 'PARK-01' LIMIT 1),
  'North Gate Exit Lane',
  (SELECT id FROM users WHERE email = 'rohan.student@campus.edu' LIMIT 1),
  (SELECT id FROM departments WHERE code = 'ELEC' LIMIT 1),
  (SELECT id FROM staff WHERE email = 'deepak.elec@campus.edu' LIMIT 1),
  'Replaced faulty LED driver and verified illumination at dusk.',
  CURRENT_TIMESTAMP
)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 6. Sample Incident Audit Trail Updates
INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
SELECT i.id, u.id, NULL, 'Pending', 'Incident reported and registered in CampusGuard.'
FROM incidents i
JOIN users u ON u.email = 'student@campus.edu'
WHERE i.complaint_code = 'CG-2026-1001'
  AND NOT EXISTS (SELECT 1 FROM incident_updates iu WHERE iu.incident_id = i.id);

INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
SELECT i.id, u.id, 'Pending', 'In Progress', 'Assigned to IT & Network Support (Ramesh Verma) for switch diagnostics.'
FROM incidents i
JOIN users u ON u.email = 'admin@campus.edu'
WHERE i.complaint_code = 'CG-2026-1001'
  AND (SELECT COUNT(*) FROM incident_updates iu WHERE iu.incident_id = i.id) = 1;

INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
SELECT i.id, u.id, NULL, 'Pending', 'Incident reported and registered in CampusGuard.'
FROM incidents i
JOIN users u ON u.email = 'student@campus.edu'
WHERE i.complaint_code = 'CG-2026-1002'
  AND NOT EXISTS (SELECT 1 FROM incident_updates iu WHERE iu.incident_id = i.id);

INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
SELECT i.id, u.id, NULL, 'Pending', 'Incident reported and registered in CampusGuard.'
FROM incidents i
JOIN users u ON u.email = 'rohan.student@campus.edu'
WHERE i.complaint_code = 'CG-2026-1003'
  AND NOT EXISTS (SELECT 1 FROM incident_updates iu WHERE iu.incident_id = i.id);

INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
SELECT i.id, u.id, 'In Progress', 'Resolved', 'Replaced faulty LED driver and tested illumination.'
FROM incidents i
JOIN users u ON u.email = 'admin@campus.edu'
WHERE i.complaint_code = 'CG-2026-1003'
  AND (SELECT COUNT(*) FROM incident_updates iu WHERE iu.incident_id = i.id) = 1;
