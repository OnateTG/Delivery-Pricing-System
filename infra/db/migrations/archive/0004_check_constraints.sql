ALTER TABLE delivery_pricing_rules ADD CONSTRAINT fee_minor_positive CHECK (fee_minor >= 0);
ALTER TABLE delivery_pricing_rules ADD CONSTRAINT effective_dates_valid CHECK (effective_to IS NULL OR effective_to > effective_from);
ALTER TABLE delivery_zones ADD CONSTRAINT distance_range_valid CHECK (max_distance_meters > min_distance_meters);
