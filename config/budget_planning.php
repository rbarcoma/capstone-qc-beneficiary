<?php

return [
    // Deployment-managed permission for read-only budget estimates only.
    // Database approval is necessary but does not authorize runtime use.
    // Each entry must name building_id, inclusive from/to billing months,
    // authorization_reference, authorized_by, authorized_at (ISO 8601), and
    // tariff: { configuration_id, version, approved_hash }.
    // Never place a rate here: it comes exclusively from the pinned record.
    // No operational authorization is shipped. See ML_AND_DSS_RULES.md.
    'authorizations' => [],
];
