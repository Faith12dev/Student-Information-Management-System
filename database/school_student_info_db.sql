-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 08, 2026 at 05:24 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `school_student_info_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `audit_log`
--

CREATE TABLE `audit_log` (
  `log_id` bigint(20) NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `action` varchar(30) NOT NULL,
  `table_affected` varchar(60) NOT NULL,
  `record_id` varchar(40) DEFAULT NULL,
  `details` text DEFAULT NULL,
  `action_time` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `audit_log`
--

INSERT INTO `audit_log` (`log_id`, `user_id`, `action`, `table_affected`, `record_id`, `details`, `action_time`) VALUES
(1, 1, 'INSERT', 'students', '1', 'Student record created with admission number SIMS-2026-000001.', '2026-10-27 21:01:49'),
(2, 1, 'UPDATE', 'students', '1', 'Student record updated.', '2026-10-27 21:30:45'),
(3, 1, 'INSERT', 'guardians', '2', 'Guardian linked to student 1.', '2026-10-27 21:32:06'),
(4, 1, 'INSERT', 'previous_schools', '1', 'Previous school added for student 1.', '2026-10-27 21:35:51'),
(5, 1, 'INSERT', 'student_activities', '1', 'Student activity added.', '2026-10-27 21:46:04'),
(6, 1, 'INSERT', 'student_enrolments', '1', 'Student enrolled in class 2 for term 1.', '2026-10-29 09:06:25'),
(7, 1, 'UPDATE', 'students', '1', 'Current school level, class, and term updated from enrolment.', '2026-10-29 09:06:26'),
(8, 1, 'INSERT', 'student_documents', '1', 'Student document uploaded.', '2026-10-29 09:07:03'),
(9, 1, 'INSERT', 'users', '2', 'User account created with role Records Officer.', '2026-10-29 10:00:59'),
(10, 1, 'INSERT', 'users', '3', 'User account created with role Head Teacher.', '2026-10-29 10:02:07'),
(11, 1, 'UPDATE', 'users', '3', 'User account details or access changed.', '2026-10-29 10:02:27');

-- --------------------------------------------------------

--
-- Table structure for table `classes`
--

CREATE TABLE `classes` (
  `class_id` int(11) NOT NULL,
  `class_name` varchar(30) NOT NULL,
  `stream` varchar(20) DEFAULT NULL,
  `school_level` enum('Nursery','Primary','Secondary') NOT NULL,
  `class_teacher_id` int(11) DEFAULT NULL,
  `capacity` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `classes`
--

INSERT INTO `classes` (`class_id`, `class_name`, `stream`, `school_level`, `class_teacher_id`, `capacity`, `created_at`, `updated_at`) VALUES
(1, 'Baby Class', NULL, 'Nursery', NULL, 40, '2026-10-29 09:01:31', NULL),
(2, 'P.1', NULL, 'Primary', NULL, 40, '2026-10-29 09:01:31', NULL),
(3, 'S.1', NULL, 'Secondary', NULL, 40, '2026-10-29 09:01:31', NULL),
(4, 'Middle Class', NULL, 'Nursery', NULL, NULL, '2026-10-29 09:13:09', NULL),
(5, 'Top Class', NULL, 'Nursery', NULL, NULL, '2026-10-29 09:13:09', NULL),
(6, 'P.2', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(7, 'P.3', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(8, 'P.4', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(9, 'P.5', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(10, 'P.6', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(11, 'P.7', NULL, 'Primary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(12, 'S.2', NULL, 'Secondary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(13, 'S.3', NULL, 'Secondary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(14, 'S.4', NULL, 'Secondary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(15, 'S.5', NULL, 'Secondary', NULL, NULL, '2026-10-29 09:13:09', NULL),
(16, 'S.6', NULL, 'Secondary', NULL, NULL, '2026-10-29 09:13:09', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `guardians`
--

CREATE TABLE `guardians` (
  `guardian_id` int(11) NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `relationship` enum('Father','Mother','Guardian','Sponsor','Other') NOT NULL,
  `phone` varchar(20) NOT NULL,
  `alt_phone` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `occupation` varchar(60) DEFAULT NULL,
  `address` varchar(150) DEFAULT NULL,
  `national_id` varchar(30) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `guardians`
--

INSERT INTO `guardians` (`guardian_id`, `full_name`, `relationship`, `phone`, `alt_phone`, `email`, `occupation`, `address`, `national_id`, `created_at`, `updated_at`) VALUES
(1, 'John Doe', 'Father', '0742671948', NULL, NULL, NULL, NULL, NULL, '2026-10-27 21:01:49', NULL),
(2, 'Mary', 'Mother', 'Joe', '0767498008', 'maryjoe@gmail.com', NULL, 'Gulu', NULL, '2026-10-27 21:32:06', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `previous_schools`
--

CREATE TABLE `previous_schools` (
  `history_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `school_name` varchar(120) NOT NULL,
  `class_left` varchar(30) DEFAULT NULL,
  `year_left` varchar(9) DEFAULT NULL,
  `reason_for_leaving` varchar(150) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `previous_schools`
--

INSERT INTO `previous_schools` (`history_id`, `student_id`, `school_name`, `class_left`, `year_left`, `reason_for_leaving`, `created_at`, `updated_at`) VALUES
(1, 1, 'Giants Primary', 'P4', '2025', 'Suspended', '2026-10-27 21:35:51', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `staff`
--

CREATE TABLE `staff` (
  `staff_id` int(11) NOT NULL,
  `staff_no` varchar(20) NOT NULL,
  `first_name` varchar(50) NOT NULL,
  `last_name` varchar(50) NOT NULL,
  `gender` enum('Male','Female') NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `staff_type` enum('Teaching','Non-Teaching','Administration') NOT NULL,
  `status` enum('Active','On Leave','Suspended','Exited') NOT NULL DEFAULT 'Active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `students`
--

CREATE TABLE `students` (
  `student_id` int(11) NOT NULL,
  `admission_no` varchar(20) NOT NULL,
  `first_name` varchar(50) NOT NULL,
  `last_name` varchar(50) NOT NULL,
  `date_of_birth` date NOT NULL,
  `gender` enum('Male','Female') NOT NULL,
  `school_level` enum('Nursery','Primary','Secondary') NOT NULL,
  `class_id` int(11) DEFAULT NULL,
  `status` enum('Active','Transferred','Graduated','Withdrawn') NOT NULL DEFAULT 'Active',
  `nationality` varchar(40) DEFAULT NULL,
  `religion` varchar(30) DEFAULT NULL,
  `home_address` varchar(150) DEFAULT NULL,
  `photo_path` varchar(255) DEFAULT NULL,
  `admission_date` date NOT NULL,
  `term_id` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `students`
--

INSERT INTO `students` (`student_id`, `admission_no`, `first_name`, `last_name`, `date_of_birth`, `gender`, `school_level`, `class_id`, `status`, `nationality`, `religion`, `home_address`, `photo_path`, `admission_date`, `term_id`, `created_at`, `updated_at`) VALUES
(1, 'SIMS-2026-000001', 'Janny', 'Doe', '2000-06-01', 'Female', 'Primary', 2, 'Active', 'Ugandan', 'Catholic', 'Gulu', NULL, '2026-01-01', 1, '2026-10-27 21:01:49', '2026-10-29 09:06:25');

-- --------------------------------------------------------

--
-- Table structure for table `student_activities`
--

CREATE TABLE `student_activities` (
  `activity_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `activity_name` varchar(80) NOT NULL,
  `role_played` varchar(50) DEFAULT NULL,
  `term_id` int(11) DEFAULT NULL,
  `remarks` varchar(200) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student_activities`
--

INSERT INTO `student_activities` (`activity_id`, `student_id`, `activity_name`, `role_played`, `term_id`, `remarks`, `created_at`, `updated_at`) VALUES
(1, 1, 'Interact Club', 'Secretary', NULL, NULL, '2026-10-27 21:46:04', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `student_documents`
--

CREATE TABLE `student_documents` (
  `document_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `document_type` enum('Birth Certificate','Report Card','Transfer Letter','Medical Form','Photo','Other') NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `issued_date` date DEFAULT NULL,
  `uploaded_by` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student_documents`
--

INSERT INTO `student_documents` (`document_id`, `student_id`, `document_type`, `file_path`, `issued_date`, `uploaded_by`, `created_at`, `updated_at`) VALUES
(1, 1, 'Birth Certificate', '0c43dfd681b4d97ccd242922d7622159a46639c5.pdf', NULL, 1, '2026-10-29 09:07:03', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `student_enrolments`
--

CREATE TABLE `student_enrolments` (
  `enrolment_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `term_id` int(11) NOT NULL,
  `roll_number` varchar(15) DEFAULT NULL,
  `outcome` enum('Promoted','Repeated','Pending','Left') NOT NULL DEFAULT 'Pending',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student_enrolments`
--

INSERT INTO `student_enrolments` (`enrolment_id`, `student_id`, `class_id`, `term_id`, `roll_number`, `outcome`, `created_at`, `updated_at`) VALUES
(1, 1, 2, 1, NULL, 'Pending', '2026-10-29 09:06:25', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `student_guardians`
--

CREATE TABLE `student_guardians` (
  `link_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `guardian_id` int(11) NOT NULL,
  `is_primary_contact` tinyint(1) NOT NULL DEFAULT 0,
  `is_fee_payer` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student_guardians`
--

INSERT INTO `student_guardians` (`link_id`, `student_id`, `guardian_id`, `is_primary_contact`, `is_fee_payer`, `created_at`, `updated_at`) VALUES
(1, 1, 1, 0, 0, '2026-10-27 21:01:49', NULL),
(2, 1, 2, 1, 0, '2026-10-27 21:32:06', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `student_transfers`
--

CREATE TABLE `student_transfers` (
  `transfer_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `transfer_date` date NOT NULL,
  `destination_school` varchar(120) DEFAULT NULL,
  `reason` varchar(200) DEFAULT NULL,
  `cleared_by` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `terms`
--

CREATE TABLE `terms` (
  `term_id` int(11) NOT NULL,
  `academic_year` varchar(9) NOT NULL,
  `term_name` enum('Term 1','Term 2','Term 3') NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `is_current` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `terms`
--

INSERT INTO `terms` (`term_id`, `academic_year`, `term_name`, `start_date`, `end_date`, `is_current`, `created_at`, `updated_at`) VALUES
(1, '2026', 'Term 3', '2026-09-14', '2026-12-04', 1, '2026-10-29 09:01:31', NULL),
(2, '2026', 'Term 1', '2026-02-10', '2026-05-01', 0, '2026-10-29 09:36:56', NULL),
(3, '2026', 'Term 2', '2026-05-25', '2026-08-21', 0, '2026-10-29 09:36:56', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `role` enum('Administrator','Head Teacher','Class Teacher','Records Officer') NOT NULL,
  `linked_id` int(11) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `last_login` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`user_id`, `username`, `password_hash`, `full_name`, `role`, `linked_id`, `is_active`, `last_login`, `created_at`, `updated_at`) VALUES
(1, 'admin', '$2y$10$CZIFcHeXIUPEEfAql/TJwOHQDOHLGRsAbji3sq47LtfKADe68qi9y', 'System Administrator', 'Administrator', NULL, 1, '2026-11-19 13:04:38', '2026-10-26 15:36:39', '2026-10-27 20:46:45'),
(2, 'mercy', '$2y$10$7PJFcEwldClBjgYBGWb8GueK9zP1f84mxO0QAUpFYr4te2gT0Su4W', 'Mercy Acen', 'Records Officer', NULL, 1, NULL, '2026-10-29 10:00:59', NULL),
(3, 'job', '$2y$10$NeNXu0c3e6uSMk3G13o5/.kZWiC36nA2d4lJ.XCTAQl5yj5fUlPZm', 'Okello Job', 'Head Teacher', NULL, 1, NULL, '2026-10-29 10:02:07', '2026-10-29 10:02:27');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `audit_log`
--
ALTER TABLE `audit_log`
  ADD PRIMARY KEY (`log_id`),
  ADD KEY `fk_audit_log_user_id` (`user_id`);

--
-- Indexes for table `classes`
--
ALTER TABLE `classes`
  ADD PRIMARY KEY (`class_id`),
  ADD KEY `fk_classes_class_teacher_id` (`class_teacher_id`);

--
-- Indexes for table `guardians`
--
ALTER TABLE `guardians`
  ADD PRIMARY KEY (`guardian_id`);

--
-- Indexes for table `previous_schools`
--
ALTER TABLE `previous_schools`
  ADD PRIMARY KEY (`history_id`),
  ADD KEY `fk_previous_schools_student_id` (`student_id`);

--
-- Indexes for table `staff`
--
ALTER TABLE `staff`
  ADD PRIMARY KEY (`staff_id`),
  ADD UNIQUE KEY `staff_no` (`staff_no`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `students`
--
ALTER TABLE `students`
  ADD PRIMARY KEY (`student_id`),
  ADD UNIQUE KEY `admission_no` (`admission_no`),
  ADD KEY `fk_students_class_id` (`class_id`),
  ADD KEY `fk_students_term_id` (`term_id`);

--
-- Indexes for table `student_activities`
--
ALTER TABLE `student_activities`
  ADD PRIMARY KEY (`activity_id`),
  ADD KEY `fk_student_activities_student_id` (`student_id`),
  ADD KEY `fk_student_activities_term_id` (`term_id`);

--
-- Indexes for table `student_documents`
--
ALTER TABLE `student_documents`
  ADD PRIMARY KEY (`document_id`),
  ADD KEY `fk_student_documents_student_id` (`student_id`),
  ADD KEY `fk_student_documents_uploaded_by` (`uploaded_by`);

--
-- Indexes for table `student_enrolments`
--
ALTER TABLE `student_enrolments`
  ADD PRIMARY KEY (`enrolment_id`),
  ADD KEY `fk_student_enrolments_student_id` (`student_id`),
  ADD KEY `fk_student_enrolments_class_id` (`class_id`),
  ADD KEY `fk_student_enrolments_term_id` (`term_id`);

--
-- Indexes for table `student_guardians`
--
ALTER TABLE `student_guardians`
  ADD PRIMARY KEY (`link_id`),
  ADD KEY `fk_student_guardians_student_id` (`student_id`),
  ADD KEY `fk_student_guardians_guardian_id` (`guardian_id`);

--
-- Indexes for table `student_transfers`
--
ALTER TABLE `student_transfers`
  ADD PRIMARY KEY (`transfer_id`),
  ADD KEY `fk_student_transfers_student_id` (`student_id`),
  ADD KEY `fk_student_transfers_cleared_by` (`cleared_by`);

--
-- Indexes for table `terms`
--
ALTER TABLE `terms`
  ADD PRIMARY KEY (`term_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `username` (`username`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `audit_log`
--
ALTER TABLE `audit_log`
  MODIFY `log_id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `classes`
--
ALTER TABLE `classes`
  MODIFY `class_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `guardians`
--
ALTER TABLE `guardians`
  MODIFY `guardian_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `previous_schools`
--
ALTER TABLE `previous_schools`
  MODIFY `history_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `staff`
--
ALTER TABLE `staff`
  MODIFY `staff_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `students`
--
ALTER TABLE `students`
  MODIFY `student_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `student_activities`
--
ALTER TABLE `student_activities`
  MODIFY `activity_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `student_documents`
--
ALTER TABLE `student_documents`
  MODIFY `document_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `student_enrolments`
--
ALTER TABLE `student_enrolments`
  MODIFY `enrolment_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `student_guardians`
--
ALTER TABLE `student_guardians`
  MODIFY `link_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `student_transfers`
--
ALTER TABLE `student_transfers`
  MODIFY `transfer_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `terms`
--
ALTER TABLE `terms`
  MODIFY `term_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `audit_log`
--
ALTER TABLE `audit_log`
  ADD CONSTRAINT `fk_audit_log_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`);

--
-- Constraints for table `classes`
--
ALTER TABLE `classes`
  ADD CONSTRAINT `fk_classes_class_teacher_id` FOREIGN KEY (`class_teacher_id`) REFERENCES `staff` (`staff_id`);

--
-- Constraints for table `previous_schools`
--
ALTER TABLE `previous_schools`
  ADD CONSTRAINT `fk_previous_schools_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`);

--
-- Constraints for table `students`
--
ALTER TABLE `students`
  ADD CONSTRAINT `fk_students_class_id` FOREIGN KEY (`class_id`) REFERENCES `classes` (`class_id`),
  ADD CONSTRAINT `fk_students_term_id` FOREIGN KEY (`term_id`) REFERENCES `terms` (`term_id`);

--
-- Constraints for table `student_activities`
--
ALTER TABLE `student_activities`
  ADD CONSTRAINT `fk_student_activities_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`),
  ADD CONSTRAINT `fk_student_activities_term_id` FOREIGN KEY (`term_id`) REFERENCES `terms` (`term_id`);

--
-- Constraints for table `student_documents`
--
ALTER TABLE `student_documents`
  ADD CONSTRAINT `fk_student_documents_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`),
  ADD CONSTRAINT `fk_student_documents_uploaded_by` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`user_id`);

--
-- Constraints for table `student_enrolments`
--
ALTER TABLE `student_enrolments`
  ADD CONSTRAINT `fk_student_enrolments_class_id` FOREIGN KEY (`class_id`) REFERENCES `classes` (`class_id`),
  ADD CONSTRAINT `fk_student_enrolments_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`),
  ADD CONSTRAINT `fk_student_enrolments_term_id` FOREIGN KEY (`term_id`) REFERENCES `terms` (`term_id`);

--
-- Constraints for table `student_guardians`
--
ALTER TABLE `student_guardians`
  ADD CONSTRAINT `fk_student_guardians_guardian_id` FOREIGN KEY (`guardian_id`) REFERENCES `guardians` (`guardian_id`),
  ADD CONSTRAINT `fk_student_guardians_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`);

--
-- Constraints for table `student_transfers`
--
ALTER TABLE `student_transfers`
  ADD CONSTRAINT `fk_student_transfers_cleared_by` FOREIGN KEY (`cleared_by`) REFERENCES `staff` (`staff_id`),
  ADD CONSTRAINT `fk_student_transfers_student_id` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
