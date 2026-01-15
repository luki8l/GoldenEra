-- Add partners column to workouts table to store participant names
ALTER TABLE workouts ADD COLUMN partners text[];
