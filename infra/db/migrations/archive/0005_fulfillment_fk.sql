ALTER TABLE fulfillment_locations ADD CONSTRAINT fulfillment_locations_merchant_id_fk FOREIGN KEY (merchant_id) REFERENCES merchants(id);
