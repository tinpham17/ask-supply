-- Insert products data
INSERT INTO products (name, sku, category, unit_of_measure, unit_price, stock_quantity, supplier_name, country_of_origin) VALUES
('Organic Matcha Powder', 'MAT-001', 'Tea Powder', 'kg', 45.99, 150, 'Green Leaf Organics', 'Japan'),
('Beetroot Powder', 'BET-002', 'Vegetable Powder', 'kg', 28.50, 200, 'Root Harvest Co', 'Australia'),
('Spirulina Powder', 'SPI-003', 'Algae Powder', 'kg', 65.00, 80, 'Blue Green Farms', 'Hawaii'),
('Turmeric Powder', 'TUR-004', 'Spice Powder', 'kg', 22.75, 300, 'Golden Spices Ltd', 'India'),
('Wheatgrass Powder', 'WHE-005', 'Grass Powder', 'kg', 35.25, 120, 'Green Fields Organics', 'New Zealand'),
('Maca Root Powder', 'MAC-006', 'Root Powder', 'kg', 52.50, 90, 'Andean Superfoods', 'Peru'),
('Acai Berry Powder', 'ACA-007', 'Fruit Powder', 'kg', 78.00, 60, 'Amazon Harvest', 'Brazil'),
('Cacao Powder', 'CAC-008', 'Bean Powder', 'kg', 31.99, 180, 'Cacao Source', 'Ecuador'),
('Ashwagandha Powder', 'ASH-009', 'Herb Powder', 'kg', 58.75, 75, 'Ayurvedic Roots', 'India'),
('Chlorella Powder', 'CHL-010', 'Algae Powder', 'kg', 42.50, 100, 'Pure Algae Co', 'Taiwan'),
('Goji Berry Powder', 'GOJ-011', 'Fruit Powder', 'kg', 68.00, 70, 'Tibetan Harvest', 'China'),
('Moringa Leaf Powder', 'MOR-012', 'Leaf Powder', 'kg', 38.25, 140, 'Moringa Farms', 'Kenya'),
('Camu Camu Powder', 'CAM-013', 'Fruit Powder', 'kg', 85.50, 45, 'Amazon Superfoods', 'Peru'),
('Reishi Mushroom Powder', 'REI-014', 'Mushroom Powder', 'kg', 95.00, 35, 'Forest Medicinals', 'China'),
('Baobab Powder', 'BAO-015', 'Fruit Powder', 'kg', 48.75, 85, 'African Harvest', 'South Africa'),
('Lucuma Powder', 'LUC-016', 'Fruit Powder', 'kg', 55.00, 65, 'Andean Fruits', 'Peru'),
('Pollen Powder', 'POL-017', 'Bee Product', 'kg', 125.00, 25, 'Pure Pollen Co', 'Australia'),
('Barley Grass Powder', 'BAR-018', 'Grass Powder', 'kg', 29.99, 160, 'Green Valley Organics', 'Australia');

-- Get product IDs for price history insertion
DO $$
DECLARE
  product_record RECORD;
  start_date DATE := CURRENT_DATE - INTERVAL '3 months';
  loop_date DATE;
  price_variation DECIMAL;
BEGIN
  FOR product_record IN SELECT id, unit_price FROM products LOOP
    loop_date := start_date;

    -- Generate price history for each day over 3 months
    WHILE loop_date <= CURRENT_DATE LOOP
      -- Generate realistic price variation (±10%)
      price_variation := product_record.unit_price * (0.9 + random() * 0.2);

      INSERT INTO price_history (product_id, price, currency, date_recorded)
      VALUES (
        product_record.id,
        ROUND(price_variation, 2),
        'AUD',
        loop_date
      );

      loop_date := loop_date + INTERVAL '1 day';
    END LOOP;
  END LOOP;
END $$;
