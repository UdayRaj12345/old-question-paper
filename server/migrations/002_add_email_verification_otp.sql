ALTER TABLE users
ADD COLUMN emailVerificationOtpHash VARCHAR(255) NULL,
ADD COLUMN emailVerificationOtpExpiresAt DATETIME NULL,
ADD COLUMN emailVerificationLastSentAt DATETIME NULL,
ADD COLUMN emailVerificationAttempts INT NOT NULL DEFAULT 0;
