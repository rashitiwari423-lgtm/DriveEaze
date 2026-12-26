-- Seed CAR driving skills
INSERT INTO skills (name, vehicle_type, description, active)
SELECT v.name, 'CAR', v.description, b'1'
FROM (
    SELECT 'Steering Control' AS name, 'Smooth steering wheel control and recovery through turns.' AS description
    UNION ALL SELECT 'Clutch Control', 'Clutch biting point control and smooth engagement.'
    UNION ALL SELECT 'Braking', 'Progressive braking and safe stopping distance control.'
    UNION ALL SELECT 'Gear Shifting', 'Timely upshifting and downshifting without stalling.'
    UNION ALL SELECT 'Turning', 'Mirror-signal-maneuver and safe left/right turns.'
    UNION ALL SELECT 'Reverse Parking', 'Controlled reversing and bay/parallel alignment.'
    UNION ALL SELECT 'Hill Start', 'Clutch-brake/handbrake coordination on inclines without rollback.'
    UNION ALL SELECT 'Lane Discipline', 'Maintaining proper lane positioning and safe overtaking.'
    UNION ALL SELECT 'Traffic Awareness', 'Anticipating hazards, pedestrians, and mixed traffic.'
    UNION ALL SELECT 'Road Signs', 'Recognizing and obeying regulatory and warning road signs.'
    UNION ALL SELECT 'Confidence', 'Overall composure and independent decision-making on road.'
) v
WHERE NOT EXISTS (
    SELECT 1 FROM skills s WHERE s.name = v.name AND s.vehicle_type = 'CAR'
);

-- Seed TWO_WHEELER riding skills
INSERT INTO skills (name, vehicle_type, description, active)
SELECT v.name, 'TWO_WHEELER', v.description, b'1'
FROM (
    SELECT 'Balance' AS name, 'Low-speed stability and straight-line riding balance.' AS description
    UNION ALL SELECT 'Braking', 'Coordinated front and rear braking without skidding.'
    UNION ALL SELECT 'Turning', 'Safe cornering, indicator usage, and shoulder checks.'
    UNION ALL SELECT 'Gear Control', 'Smooth throttle and gear/clutch coordination.'
    UNION ALL SELECT 'Traffic Awareness', 'Hazard anticipation and gap judgment in traffic.'
    UNION ALL SELECT 'Road Signs', 'Understanding mandatory and cautionary traffic signs.'
    UNION ALL SELECT 'Lane Discipline', 'Consistent lane adherence and safe passing.'
    UNION ALL SELECT 'Confidence', 'Overall riding composure in real traffic conditions.'
) v
WHERE NOT EXISTS (
    SELECT 1 FROM skills s WHERE s.name = v.name AND s.vehicle_type = 'TWO_WHEELER'
);
