CREATE TABLE `admin_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`full_name` text NOT NULL,
	`title` text NOT NULL,
	`photo_url` text,
	`password_hash` text NOT NULL,
	`role` text NOT NULL DEFAULT ('managing_director'),
	`two_factor_enabled` boolean NOT NULL DEFAULT false,
	`two_factor_pin_hash` text,
	`is_active` boolean NOT NULL DEFAULT true,
	`last_login` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `admin_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_accounts_username_unique` UNIQUE(`username`),
	CONSTRAINT `admin_accounts_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `appointment_action_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`appointment_id` int NOT NULL,
	`doctor_id` int NOT NULL,
	`request_type` text NOT NULL,
	`requested_date` date,
	`requested_time_slot` text,
	`reason` text NOT NULL,
	`status` text NOT NULL DEFAULT ('pending'),
	`reviewed_by` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `appointment_action_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`appointment_code` varchar(255) NOT NULL,
	`doctor_id` int NOT NULL,
	`appointment_date` date NOT NULL,
	`time_slot` text NOT NULL,
	`serial_number` int NOT NULL,
	`patient_name` text NOT NULL,
	`age` int NOT NULL,
	`sex` text NOT NULL,
	`district` text NOT NULL,
	`upazila` text NOT NULL,
	`union_name` text NOT NULL,
	`village` text NOT NULL,
	`mobile` text NOT NULL,
	`referred_by` text,
	`status` text NOT NULL DEFAULT ('waiting'),
	`booking_source` text NOT NULL DEFAULT ('online'),
	`active_slot_key` varchar(255),
	`patient_id` int,
	`follow_up_date` date,
	`notes` text,
	`created_by_user_id` int,
	`called_at` timestamp,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`),
	CONSTRAINT `appointments_appointment_code_unique` UNIQUE(`appointment_code`),
	CONSTRAINT `appointments_active_slot_key_unique` UNIQUE(`active_slot_key`),
	CONSTRAINT `uq_doctor_date_serial` UNIQUE(`doctor_id`,`appointment_date`,`serial_number`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actor_id` int,
	`actor_name` text NOT NULL,
	`actor_role` text NOT NULL,
	`action` text NOT NULL,
	`module` text NOT NULL,
	`target_id` text,
	`details` text,
	`ip_address` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_bn` text NOT NULL,
	`campaign_date` date NOT NULL,
	`location_bn` text NOT NULL,
	`description_bn` text NOT NULL,
	`image_path` text NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consultations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consultation_code` varchar(255) NOT NULL,
	`doctor_id` int NOT NULL,
	`patient_id` int NOT NULL,
	`appointment_id` int,
	`visit_date` date NOT NULL,
	`chief_complaints` text NOT NULL DEFAULT (''),
	`history_of_present_illness` text DEFAULT (''),
	`physical_examination` text DEFAULT (''),
	`blood_pressure` text DEFAULT (''),
	`pulse_rate` text DEFAULT (''),
	`temperature` text DEFAULT (''),
	`respiratory_rate` text DEFAULT (''),
	`oxygen_saturation` text DEFAULT (''),
	`height` text DEFAULT (''),
	`weight` text DEFAULT (''),
	`diagnosis` text DEFAULT (''),
	`clinical_notes` text DEFAULT (''),
	`treatment_plan` text DEFAULT (''),
	`investigation_recommendations` text DEFAULT (''),
	`follow_up_date` date,
	`status` text NOT NULL DEFAULT ('draft'),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consultations_id` PRIMARY KEY(`id`),
	CONSTRAINT `consultations_consultation_code_unique` UNIQUE(`consultation_code`)
);
--> statement-breakpoint
CREATE TABLE `contact_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` text NOT NULL,
	`mobile` text NOT NULL,
	`subject` text NOT NULL,
	`message` text NOT NULL,
	`is_read` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `contact_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name_bn` text NOT NULL,
	`name_en` text NOT NULL,
	`icon_name` text NOT NULL DEFAULT ('Stethoscope'),
	`description_bn` text NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `departments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_leave_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`leave_type` text NOT NULL DEFAULT ('casual'),
	`start_date` date NOT NULL,
	`end_date` date NOT NULL,
	`days_count` int NOT NULL DEFAULT 1,
	`reason` text NOT NULL,
	`attachment_name` text,
	`attachment_data` longtext,
	`status` text NOT NULL DEFAULT ('pending'),
	`reviewed_by` text,
	`review_notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doctor_leave_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`category` text NOT NULL DEFAULT ('new_appointment'),
	`is_read` boolean NOT NULL DEFAULT false,
	`related_id` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doctor_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_profile_change_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`requested_changes_json` text NOT NULL,
	`reason` text NOT NULL,
	`status` text NOT NULL DEFAULT ('pending'),
	`reviewed_by` text,
	`review_notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doctor_profile_change_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_schedule_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`request_type` text NOT NULL DEFAULT ('update_slot'),
	`day_of_week` int,
	`target_date` date,
	`start_time` text,
	`end_time` text,
	`slot_minutes` int DEFAULT 15,
	`max_patients` int DEFAULT 20,
	`reason` text NOT NULL,
	`status` text NOT NULL DEFAULT ('pending'),
	`reviewed_by` text,
	`review_notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doctor_schedule_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`day_of_week` int NOT NULL,
	`start_time` varchar(10) NOT NULL,
	`end_time` text NOT NULL,
	`slot_minutes` int NOT NULL DEFAULT 15,
	`max_patients` int NOT NULL DEFAULT 20,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `doctor_schedules_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_doctor_day_start` UNIQUE(`doctor_id`,`day_of_week`,`start_time`)
);
--> statement-breakpoint
CREATE TABLE `doctors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`department_id` int NOT NULL,
	`name_bn` text NOT NULL,
	`name_en` text,
	`qualification_bn` text NOT NULL,
	`designation_bn` text NOT NULL,
	`specialty_bn` text NOT NULL,
	`room_no` text NOT NULL DEFAULT ('Ã Â¦Â°Ã Â§ÂÃ Â¦Â®-Ã Â§Â§Ã Â§Â¦Ã Â§Â§'),
	`consultation_fee` decimal(10,2) NOT NULL DEFAULT '500.00',
	`photo` text NOT NULL,
	`bio_bn` text,
	`bmdc_number` text,
	`experience_years` int NOT NULL DEFAULT 8,
	`phone` text,
	`email` text,
	`password_hash` text,
	`signature_text` text,
	`portal_settings_json` text,
	`is_featured` boolean NOT NULL DEFAULT true,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `doctors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `emergency_cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`case_code` varchar(255) NOT NULL,
	`patient_name` text NOT NULL,
	`age` int NOT NULL,
	`gender` text NOT NULL,
	`phone` text NOT NULL,
	`triage_level` text NOT NULL DEFAULT ('urgent'),
	`chief_complaint` text NOT NULL,
	`assigned_doctor_id` int,
	`bed_id` int,
	`status` text NOT NULL DEFAULT ('active'),
	`arrival_time` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `emergency_cases_id` PRIMARY KEY(`id`),
	CONSTRAINT `emergency_cases_case_code_unique` UNIQUE(`case_code`)
);
--> statement-breakpoint
CREATE TABLE `finance_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`txn_code` varchar(255) NOT NULL,
	`type` text NOT NULL,
	`category` text NOT NULL,
	`title` text NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`payment_method` text NOT NULL DEFAULT ('cash'),
	`status` text NOT NULL DEFAULT ('paid'),
	`patient_name` text,
	`doctor_id` int,
	`department_id` int,
	`recorded_by` text,
	`txn_date` date NOT NULL,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `finance_transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_transactions_txn_code_unique` UNIQUE(`txn_code`)
);
--> statement-breakpoint
CREATE TABLE `follow_ups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`doctor_id` int NOT NULL,
	`patient_id` int NOT NULL,
	`appointment_id` int,
	`prescription_id` int,
	`follow_up_date` date NOT NULL,
	`reason` text NOT NULL,
	`status` text NOT NULL DEFAULT ('scheduled'),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `follow_ups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gallery` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_bn` text NOT NULL,
	`category_bn` text NOT NULL,
	`image_path` text NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `gallery_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `health_tips` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_bn` text NOT NULL,
	`summary_bn` text NOT NULL,
	`author_bn` text NOT NULL,
	`published_date` date NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `health_tips_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hospital_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`hospital_name_bn` text NOT NULL,
	`hospital_name_en` text NOT NULL,
	`address_bn` text NOT NULL,
	`phone` text NOT NULL,
	`whatsapp` text NOT NULL,
	`email` text,
	`emergency_badge_bn` text NOT NULL,
	`about_bn` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hospital_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`item_code` varchar(255) NOT NULL,
	`item_name` text NOT NULL,
	`category` text NOT NULL,
	`quantity` int NOT NULL DEFAULT 0,
	`min_stock_level` int NOT NULL DEFAULT 10,
	`unit` text NOT NULL DEFAULT ('pcs'),
	`unit_cost` decimal(10,2) NOT NULL,
	`supplier` text NOT NULL,
	`last_restocked_date` date NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_items_item_code_unique` UNIQUE(`item_code`)
);
--> statement-breakpoint
CREATE TABLE `lab_tests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`test_code` varchar(255) NOT NULL,
	`patient_name` text NOT NULL,
	`patient_phone` text NOT NULL,
	`doctor_name` text NOT NULL,
	`test_name` text NOT NULL,
	`category` text NOT NULL,
	`fee` decimal(10,2) NOT NULL,
	`status` text NOT NULL DEFAULT ('pending'),
	`result_summary` text,
	`ordered_date` date NOT NULL,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lab_tests_id` PRIMARY KEY(`id`),
	CONSTRAINT `lab_tests_test_code_unique` UNIQUE(`test_code`)
);
--> statement-breakpoint
CREATE TABLE `medical_equipment` (
	`id` int AUTO_INCREMENT NOT NULL,
	`asset_code` varchar(255) NOT NULL,
	`name` text NOT NULL,
	`department_name` text NOT NULL,
	`model_serial` text NOT NULL,
	`purchase_date` date NOT NULL,
	`warranty_expiry` date,
	`last_maintenance_date` date,
	`next_maintenance_date` date,
	`status` text NOT NULL DEFAULT ('operational'),
	`notes` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `medical_equipment_id` PRIMARY KEY(`id`),
	CONSTRAINT `medical_equipment_asset_code_unique` UNIQUE(`asset_code`)
);
--> statement-breakpoint
CREATE TABLE `notices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`notice_text_bn` text NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`type` text NOT NULL DEFAULT ('info'),
	`module` text NOT NULL DEFAULT ('system'),
	`is_read` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `patient_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patient_name` text NOT NULL,
	`treatment_dept` text NOT NULL,
	`rating` int NOT NULL DEFAULT 5,
	`review_text` text NOT NULL,
	`is_approved` boolean NOT NULL DEFAULT true,
	`is_featured` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `patient_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`patient_code` varchar(255) NOT NULL,
	`full_name` text NOT NULL,
	`age` int NOT NULL,
	`gender` text NOT NULL,
	`phone` text NOT NULL,
	`address` text NOT NULL,
	`blood_group` text,
	`allergies` text,
	`medical_history` text,
	`current_medications` text,
	`emergency_contact` text,
	`assigned_doctor_id` int,
	`department_id` int,
	`patient_type` text NOT NULL DEFAULT ('outpatient'),
	`diagnosis_summary` text,
	`visit_date` date NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `patients_id` PRIMARY KEY(`id`),
	CONSTRAINT `patients_patient_code_unique` UNIQUE(`patient_code`)
);
--> statement-breakpoint
CREATE TABLE `pharmacy_medicines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`medicine_code` varchar(255) NOT NULL,
	`name` text NOT NULL,
	`generic_name` text NOT NULL,
	`category` text NOT NULL,
	`manufacturer` text NOT NULL,
	`stock_qty` int NOT NULL DEFAULT 0,
	`reorder_level` int NOT NULL DEFAULT 20,
	`unit_price` decimal(10,2) NOT NULL,
	`expiry_date` date NOT NULL,
	`batch_no` text NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pharmacy_medicines_id` PRIMARY KEY(`id`),
	CONSTRAINT `pharmacy_medicines_medicine_code_unique` UNIQUE(`medicine_code`)
);
--> statement-breakpoint
CREATE TABLE `prescription_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`prescription_id` int NOT NULL,
	`version` int NOT NULL,
	`snapshot_json` text NOT NULL,
	`changed_by_doctor_id` int NOT NULL,
	`change_reason` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prescription_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prescriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`prescription_code` varchar(255) NOT NULL,
	`doctor_id` int NOT NULL,
	`patient_id` int NOT NULL,
	`consultation_id` int,
	`appointment_id` int,
	`prescription_date` date NOT NULL,
	`chief_complaints` text DEFAULT (''),
	`diagnosis` text DEFAULT (''),
	`clinical_findings` text DEFAULT (''),
	`investigation_advice` text DEFAULT (''),
	`medicines_json` text NOT NULL DEFAULT ('[]'),
	`general_advice` text DEFAULT (''),
	`follow_up_date` date,
	`status` text NOT NULL DEFAULT ('draft'),
	`version` int NOT NULL DEFAULT 1,
	`parent_prescription_id` int,
	`amendment_reason` text,
	`finalized_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prescriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `prescriptions_prescription_code_unique` UNIQUE(`prescription_code`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`role` varchar(255) NOT NULL,
	`label` text NOT NULL,
	`description` text NOT NULL,
	`permissions_json` text NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permissions_role_unique` UNIQUE(`role`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_bn` text NOT NULL,
	`category_bn` text NOT NULL,
	`description_bn` text NOT NULL,
	`icon_name` text NOT NULL DEFAULT ('HeartPulse'),
	`sort_order` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sliders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_bn` text NOT NULL,
	`subtitle_bn` text NOT NULL,
	`message_bn` text NOT NULL,
	`speaker_name_bn` text NOT NULL,
	`speaker_role_bn` text NOT NULL,
	`image_path` text NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `sliders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `staff` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employee_code` varchar(255) NOT NULL,
	`full_name_bn` text NOT NULL,
	`designation_bn` text NOT NULL,
	`department_bn` text NOT NULL,
	`mobile` text NOT NULL,
	`shift_name` text NOT NULL DEFAULT ('Ã Â¦Â¸Ã Â¦â€¢Ã Â¦Â¾Ã Â¦Â² (Ã Â§Â¦Ã Â§Â®:Ã Â§Â¦Ã Â§Â¦ - Ã Â§Â§Ã Â§Â¬:Ã Â§Â¦Ã Â§Â¦)'),
	`email` text,
	`base_salary` decimal(10,2) NOT NULL DEFAULT '18000.00',
	`allowance` decimal(10,2) NOT NULL DEFAULT '2000.00',
	`join_date` date DEFAULT '2025-01-01',
	`performance_score` int NOT NULL DEFAULT 90,
	`password_hash` text,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_employee_code_unique` UNIQUE(`employee_code`)
);
--> statement-breakpoint
CREATE TABLE `staff_attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`attendance_date` date NOT NULL,
	`check_in_time` text,
	`check_out_time` text,
	`status` text NOT NULL DEFAULT ('present'),
	`early_leave` boolean NOT NULL DEFAULT false,
	`remarks` text,
	`recorded_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_staff_date` UNIQUE(`staff_id`,`attendance_date`)
);
--> statement-breakpoint
CREATE TABLE `staff_leaves` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`leave_type` text NOT NULL DEFAULT ('casual'),
	`start_date` date NOT NULL,
	`end_date` date NOT NULL,
	`days_count` int NOT NULL DEFAULT 1,
	`reason` text NOT NULL,
	`status` text NOT NULL DEFAULT ('pending'),
	`reviewed_by` text,
	`review_notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_leaves_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `staff_payroll` (
	`id` int AUTO_INCREMENT NOT NULL,
	`staff_id` int NOT NULL,
	`salary_month` varchar(10) NOT NULL,
	`base_salary` decimal(10,2) NOT NULL,
	`allowances` decimal(10,2) NOT NULL DEFAULT '0.00',
	`bonus` decimal(10,2) NOT NULL DEFAULT '0.00',
	`deductions` decimal(10,2) NOT NULL DEFAULT '0.00',
	`net_salary` decimal(10,2) NOT NULL,
	`payment_status` text NOT NULL DEFAULT ('pending'),
	`paid_at` timestamp,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_payroll_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_staff_payroll_month` UNIQUE(`staff_id`,`salary_month`)
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`security_require_2fa` boolean NOT NULL DEFAULT false,
	`session_timeout_minutes` int NOT NULL DEFAULT 480,
	`late_threshold_time` text NOT NULL DEFAULT ('08:15'),
	`early_leave_threshold_time` text NOT NULL DEFAULT ('15:45'),
	`backup_last_at` timestamp,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `system_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uid` varchar(255) NOT NULL,
	`email` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text NOT NULL DEFAULT ('reception'),
	`doctor_id` int,
	`is_active` boolean NOT NULL DEFAULT true,
	`last_login` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_uid_unique` UNIQUE(`uid`)
);
--> statement-breakpoint
CREATE TABLE `wards_beds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bed_code` varchar(255) NOT NULL,
	`ward_name` text NOT NULL,
	`bed_type` text NOT NULL DEFAULT ('General'),
	`daily_charge` decimal(10,2) NOT NULL DEFAULT '1500.00',
	`status` text NOT NULL DEFAULT ('available'),
	`patient_id` int,
	`patient_name` text,
	`doctor_id` int,
	`admitted_at` timestamp,
	`notes` text,
	CONSTRAINT `wards_beds_id` PRIMARY KEY(`id`),
	CONSTRAINT `wards_beds_bed_code_unique` UNIQUE(`bed_code`)
);
--> statement-breakpoint
ALTER TABLE `appointment_action_requests` ADD CONSTRAINT `appointment_action_requests_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointment_action_requests` ADD CONSTRAINT `appointment_action_requests_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `consultations` ADD CONSTRAINT `consultations_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `consultations` ADD CONSTRAINT `consultations_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `consultations` ADD CONSTRAINT `consultations_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_leave_requests` ADD CONSTRAINT `doctor_leave_requests_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_notifications` ADD CONSTRAINT `doctor_notifications_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_profile_change_requests` ADD CONSTRAINT `doctor_profile_change_requests_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_schedule_requests` ADD CONSTRAINT `doctor_schedule_requests_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_schedules` ADD CONSTRAINT `doctor_schedules_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctors` ADD CONSTRAINT `doctors_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `emergency_cases` ADD CONSTRAINT `emergency_cases_assigned_doctor_id_doctors_id_fk` FOREIGN KEY (`assigned_doctor_id`) REFERENCES `doctors`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `emergency_cases` ADD CONSTRAINT `emergency_cases_bed_id_wards_beds_id_fk` FOREIGN KEY (`bed_id`) REFERENCES `wards_beds`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transactions_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transactions_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_prescription_id_prescriptions_id_fk` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patients` ADD CONSTRAINT `patients_assigned_doctor_id_doctors_id_fk` FOREIGN KEY (`assigned_doctor_id`) REFERENCES `doctors`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patients` ADD CONSTRAINT `patients_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescription_versions` ADD CONSTRAINT `prescription_versions_prescription_id_prescriptions_id_fk` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescription_versions` ADD CONSTRAINT `prescription_versions_changed_by_doctor_id_doctors_id_fk` FOREIGN KEY (`changed_by_doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_consultation_id_consultations_id_fk` FOREIGN KEY (`consultation_id`) REFERENCES `consultations`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_attendance` ADD CONSTRAINT `staff_attendance_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_attendance` ADD CONSTRAINT `staff_attendance_recorded_by_users_id_fk` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_leaves` ADD CONSTRAINT `staff_leaves_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_payroll` ADD CONSTRAINT `staff_payroll_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `wards_beds` ADD CONSTRAINT `wards_beds_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `wards_beds` ADD CONSTRAINT `wards_beds_doctor_id_doctors_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON DELETE set null ON UPDATE no action;