-- STUDENT INFORMATION MANAGEMENT SYSTEM
-- Database: school_student_info_db
-- =====================================================
CREATE DATABASE IF NOT EXISTS school_student_info_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE school_student_info_db;
 
CREATE TABLE terms (
    term_id                INT NOT NULL AUTO_INCREMENT,
    academic_year          VARCHAR(9) NOT NULL,
    term_name              ENUM('Term 1','Term 2','Term 3') NOT NULL,
    start_date             DATE NOT NULL,
    end_date               DATE NOT NULL,
    is_current             BOOLEAN NOT NULL DEFAULT FALSE,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (term_id)
) ENGINE=InnoDB;
 
CREATE TABLE classes (
    class_id               INT NOT NULL AUTO_INCREMENT,
    class_name             VARCHAR(30) NOT NULL,
    stream                 VARCHAR(20),
    school_level           ENUM('Nursery','Primary','Secondary') NOT NULL,
    class_teacher_id       INT,
    capacity               INT,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (class_id)
) ENGINE=InnoDB;
 
CREATE TABLE staff (
    staff_id               INT NOT NULL AUTO_INCREMENT,
    staff_no               VARCHAR(20) NOT NULL UNIQUE,
    first_name             VARCHAR(50) NOT NULL,
    last_name              VARCHAR(50) NOT NULL,
    gender                 ENUM('Male','Female') NOT NULL,
    phone                  VARCHAR(20),
    email                  VARCHAR(100) UNIQUE,
    staff_type             ENUM('Teaching','Non-Teaching','Administration') NOT NULL,
    status                 ENUM('Active','On Leave','Suspended','Exited') NOT NULL DEFAULT 'Active',
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (staff_id)
) ENGINE=InnoDB;
 
CREATE TABLE students (
    student_id             INT NOT NULL AUTO_INCREMENT,
    admission_no           VARCHAR(20) NOT NULL UNIQUE,
    first_name             VARCHAR(50) NOT NULL,
    last_name              VARCHAR(50) NOT NULL,
    date_of_birth          DATE NOT NULL,
    gender                 ENUM('Male','Female') NOT NULL,
    school_level           ENUM('Nursery','Primary','Secondary') NOT NULL,
    class_id               INT,
    status                 ENUM('Active','Transferred','Graduated','Withdrawn') NOT NULL DEFAULT 'Active',
    nationality            VARCHAR(40),
    religion               VARCHAR(30),
    home_address           VARCHAR(150),
    photo_path             VARCHAR(255),
    admission_date         DATE NOT NULL,
    term_id                INT,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (student_id)
) ENGINE=InnoDB;
 
CREATE TABLE guardians (
    guardian_id            INT NOT NULL AUTO_INCREMENT,
    full_name              VARCHAR(100) NOT NULL,
    relationship           ENUM('Father','Mother','Guardian','Sponsor','Other') NOT NULL,
    phone                  VARCHAR(20) NOT NULL,
    alt_phone              VARCHAR(20),
    email                  VARCHAR(100),
    occupation             VARCHAR(60),
    address                VARCHAR(150),
    national_id            VARCHAR(30),
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (guardian_id)
) ENGINE=InnoDB;
 
CREATE TABLE student_guardians (
    link_id                INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    guardian_id            INT NOT NULL,
    is_primary_contact     BOOLEAN NOT NULL DEFAULT FALSE,
    is_fee_payer           BOOLEAN NOT NULL DEFAULT FALSE,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (link_id)
) ENGINE=InnoDB;
 
CREATE TABLE student_enrolments (
    enrolment_id           INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    class_id               INT NOT NULL,
    term_id                INT NOT NULL,
    roll_number            VARCHAR(15),
    outcome                ENUM('Promoted','Repeated','Pending','Left') NOT NULL DEFAULT 'Pending',
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (enrolment_id)
) ENGINE=InnoDB;
 
CREATE TABLE previous_schools (
    history_id             INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    school_name            VARCHAR(120) NOT NULL,
    class_left             VARCHAR(30),
    year_left              VARCHAR(9),
    reason_for_leaving     VARCHAR(150),
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (history_id)
) ENGINE=InnoDB;
 
CREATE TABLE student_documents (
    document_id            INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    document_type          ENUM('Birth Certificate','Report Card','Transfer Letter','Medical Form','Photo','Other') NOT NULL,
    file_path              VARCHAR(255) NOT NULL,
    issued_date            DATE,
    uploaded_by            INT,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (document_id)
) ENGINE=InnoDB;
 
CREATE TABLE student_activities (
    activity_id            INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    activity_name          VARCHAR(80) NOT NULL,
    role_played            VARCHAR(50),
    term_id                INT,
    remarks                VARCHAR(200),
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (activity_id)
) ENGINE=InnoDB;
 
CREATE TABLE student_transfers (
    transfer_id            INT NOT NULL AUTO_INCREMENT,
    student_id             INT NOT NULL,
    transfer_date          DATE NOT NULL,
    destination_school     VARCHAR(120),
    reason                 VARCHAR(200),
    cleared_by             INT,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (transfer_id)
) ENGINE=InnoDB;
 
CREATE TABLE users (
    user_id                INT NOT NULL AUTO_INCREMENT,
    username               VARCHAR(50) NOT NULL UNIQUE,
    password_hash          VARCHAR(255) NOT NULL,
    full_name              VARCHAR(100) NOT NULL,
    role                   ENUM('Administrator','Head Teacher','Class Teacher','Records Officer') NOT NULL,
    linked_id              INT,
    is_active              BOOLEAN NOT NULL DEFAULT TRUE,
    last_login             DATETIME,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB;
 
CREATE TABLE audit_log (
    log_id                 BIGINT NOT NULL AUTO_INCREMENT,
    user_id                INT,
    action                 VARCHAR(30) NOT NULL,
    table_affected         VARCHAR(60) NOT NULL,
    record_id              VARCHAR(40),
    details                TEXT,
    action_time            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (log_id)
) ENGINE=InnoDB;
 
-- Referential integrity constraints
ALTER TABLE classes ADD CONSTRAINT fk_classes_class_teacher_id FOREIGN KEY (class_teacher_id) REFERENCES staff(staff_id);
ALTER TABLE students ADD CONSTRAINT fk_students_class_id FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE students ADD CONSTRAINT fk_students_term_id FOREIGN KEY (term_id) REFERENCES terms(term_id);
ALTER TABLE student_guardians ADD CONSTRAINT fk_student_guardians_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_guardians ADD CONSTRAINT fk_student_guardians_guardian_id FOREIGN KEY (guardian_id) REFERENCES guardians(guardian_id);
ALTER TABLE student_enrolments ADD CONSTRAINT fk_student_enrolments_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_enrolments ADD CONSTRAINT fk_student_enrolments_class_id FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE student_enrolments ADD CONSTRAINT fk_student_enrolments_term_id FOREIGN KEY (term_id) REFERENCES terms(term_id);
ALTER TABLE previous_schools ADD CONSTRAINT fk_previous_schools_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_documents ADD CONSTRAINT fk_student_documents_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_documents ADD CONSTRAINT fk_student_documents_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users(user_id);
ALTER TABLE student_activities ADD CONSTRAINT fk_student_activities_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_activities ADD CONSTRAINT fk_student_activities_term_id FOREIGN KEY (term_id) REFERENCES terms(term_id);
ALTER TABLE student_transfers ADD CONSTRAINT fk_student_transfers_student_id FOREIGN KEY (student_id) REFERENCES students(student_id);
ALTER TABLE student_transfers ADD CONSTRAINT fk_student_transfers_cleared_by FOREIGN KEY (cleared_by) REFERENCES staff(staff_id);
ALTER TABLE audit_log ADD CONSTRAINT fk_audit_log_user_id FOREIGN KEY (user_id) REFERENCES users(user_id);

-- Standard Uganda nursery, primary, and secondary class options.
-- This is safe to re-run: an existing class with the same level, name, and
-- no stream is left untouched.
INSERT INTO classes (class_name, stream, school_level, capacity)
SELECT seed.class_name, NULL, seed.school_level, NULL
FROM (
    SELECT 'Baby Class' AS class_name, 'Nursery' AS school_level
    UNION ALL SELECT 'Middle Class', 'Nursery'
    UNION ALL SELECT 'Top Class', 'Nursery'
    UNION ALL SELECT 'P.1', 'Primary'
    UNION ALL SELECT 'P.2', 'Primary'
    UNION ALL SELECT 'P.3', 'Primary'
    UNION ALL SELECT 'P.4', 'Primary'
    UNION ALL SELECT 'P.5', 'Primary'
    UNION ALL SELECT 'P.6', 'Primary'
    UNION ALL SELECT 'P.7', 'Primary'
    UNION ALL SELECT 'S.1', 'Secondary'
    UNION ALL SELECT 'S.2', 'Secondary'
    UNION ALL SELECT 'S.3', 'Secondary'
    UNION ALL SELECT 'S.4', 'Secondary'
    UNION ALL SELECT 'S.5', 'Secondary'
    UNION ALL SELECT 'S.6', 'Secondary'
) AS seed
WHERE NOT EXISTS (
    SELECT 1
    FROM classes AS existing
    WHERE existing.class_name = seed.class_name
      AND existing.school_level = seed.school_level
      AND existing.stream IS NULL
);

-- Uganda 2026 school terms. Existing records are preserved.
-- Term 1 uses the Ministry's revised 10 February opening date.
-- Correct the demo Term 3 dates previously suggested by the app guide, but
-- leave any school-customized dates untouched.
UPDATE terms
SET start_date = '2026-09-14', end_date = '2026-12-04'
WHERE academic_year = '2026'
  AND term_name = 'Term 3'
  AND start_date = '2026-09-01'
  AND end_date = '2026-12-15';

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 1', '2026-02-10', '2026-05-01', FALSE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 1'
);

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 2', '2026-05-25', '2026-08-21', FALSE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 2'
);

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 3', '2026-09-14', '2026-12-04', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 3'
);

-- Fictional coursework demonstration records only.
-- Do not add real student or staff records to this submission export.

INSERT INTO staff (staff_no, first_name, last_name, gender, phone, email, staff_type, status)
VALUES ('DEMO-TCH-001', 'Alex', 'Example', 'Female', '0700000000', 'alex.teacher@example.invalid', 'Teaching', 'Active');
SET @demo_teacher_id = LAST_INSERT_ID();

UPDATE classes
SET class_teacher_id = @demo_teacher_id
WHERE school_level = 'Primary' AND class_name = 'P.1' AND stream IS NULL;
SET @demo_class_id = (SELECT class_id FROM classes WHERE school_level = 'Primary' AND class_name = 'P.1' AND stream IS NULL LIMIT 1);
SET @demo_term_id = (SELECT term_id FROM terms WHERE academic_year = '2026' AND term_name = 'Term 1' LIMIT 1);

INSERT INTO students (admission_no, first_name, last_name, date_of_birth, gender, school_level, class_id, status, nationality, admission_date, term_id)
VALUES ('SIMS-2026-000001', 'Amina', 'Sample', '2019-03-18', 'Female', 'Primary', @demo_class_id, 'Active', 'Ugandan', '2026-02-10', @demo_term_id);
SET @demo_student_id = LAST_INSERT_ID();

INSERT INTO guardians (full_name, relationship, phone, email)
VALUES ('Jordan Sample', 'Guardian', '0700000000', 'guardian@example.invalid');
SET @demo_guardian_id = LAST_INSERT_ID();

INSERT INTO student_guardians (student_id, guardian_id, is_primary_contact, is_fee_payer)
VALUES (@demo_student_id, @demo_guardian_id, TRUE, TRUE);

INSERT INTO previous_schools (student_id, school_name, class_left, year_left, reason_for_leaving)
VALUES (@demo_student_id, 'Example Community School', 'Baby Class', '2025', 'Moved to the area');

INSERT INTO student_enrolments (student_id, class_id, term_id, roll_number, outcome)
VALUES (@demo_student_id, @demo_class_id, @demo_term_id, 'P1-001', 'Pending');

INSERT INTO student_activities (student_id, activity_name, role_played, term_id, remarks)
VALUES (@demo_student_id, 'Art Club', 'Member', @demo_term_id, 'Fictional demonstration record');