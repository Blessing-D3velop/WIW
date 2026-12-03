-- ============================================================
-- WOMEN IN WELLNESS SPA - SUPABASE SCHEMA
-- Copy and paste this entire script into Supabase SQL Editor
-- ============================================================

-- ============================================
-- 1. ENABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE IF EXISTS products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 2. CREATE PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  price NUMERIC(10,2) NOT NULL,
  originalPrice NUMERIC(10,2),
  description TEXT,
  shortDescription TEXT,
  images TEXT[],
  ingredients TEXT,
  usage TEXT,
  stock INTEGER DEFAULT 0,
  sku TEXT UNIQUE,
  tags TEXT[],
  featured BOOLEAN DEFAULT false,
  rating NUMERIC(3,2) DEFAULT 0,
  reviewCount INTEGER DEFAULT 0,
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updatedAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 3. CREATE GALLERY TABLE (for admin-uploaded images)
-- ============================================
CREATE TABLE IF NOT EXISTS gallery (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT,
  description TEXT,
  category TEXT,
  tags TEXT[],
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 4. CREATE ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  orderId TEXT UNIQUE NOT NULL,
  customer JSONB,
  items JSONB,
  subtotal NUMERIC(10,2) NOT NULL,
  shipping NUMERIC(10,2) DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  currency TEXT DEFAULT 'ZAR',
  status TEXT DEFAULT 'pending',
  paymentId TEXT,
  paymentStatus TEXT DEFAULT 'pending',
  paymentMethod TEXT,
  shippingAddress JSONB,
  notes TEXT,
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updatedAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 5. CREATE BOOKINGS TABLE (for R200 booking fee)
-- ============================================
CREATE TABLE IF NOT EXISTS bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  bookingId TEXT UNIQUE NOT NULL,
  customer JSONB,
  service TEXT,
  preferredDate DATE,
  preferredTime TIME,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  paymentStatus TEXT DEFAULT 'pending',
  paymentMethod TEXT,
  paymentId TEXT,
  amount_paid NUMERIC(10,2) DEFAULT 0,
  confirmedAt TIMESTAMP WITH TIME ZONE,
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 6. CREATE PAYMENTS TABLE (transaction log)
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  referenceId TEXT NOT NULL,
  paymentId TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL,
  method TEXT NOT NULL,
  customerEmail TEXT,
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 7. CREATE ADMIN USERS TABLE (for dashboard access)
-- ============================================
CREATE TABLE IF NOT EXISTS admins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  role TEXT DEFAULT 'admin',
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- 8. ADD TRIGGERS FOR UPDATED_AT
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updatedAt = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ============================================
-- 9. CREATE INDEXES FOR PERFORMANCE
-- ============================================
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(featured);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products(stock);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_createdat ON orders(createdAt);
CREATE INDEX IF NOT EXISTS idx_orders_orderId ON orders(orderId);

CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_createdat ON bookings(createdAt);
CREATE INDEX IF NOT EXISTS idx_bookings_bookingId ON bookings(bookingId);

CREATE INDEX IF NOT EXISTS idx_payments_referenceId ON payments(referenceId);
CREATE INDEX IF NOT EXISTS idx_payments_paymentId ON payments(paymentId);

CREATE INDEX IF NOT EXISTS idx_gallery_createdat ON gallery(createdAt);

-- ============================================
-- 10. INSERT SAMPLE PRODUCTS (for initial store)
-- ============================================
INSERT INTO products (name, category, price, description, stock, sku, featured, rating, reviewCount) VALUES
('Hydrating Facial Cleanser', 'skincare', 285, 'Gentle, sulfate-free cleanser infused with hyaluronic acid.', 45, 'WWS-CLN-001', true, 4.8, 24),
('Nourishing Facial Oil', 'skincare', 420, 'Luxurious blend of cold-pressed botanical oils.', 32, 'WWS-OIL-002', true, 4.9, 18),
('Lavender Bath Salts', 'wellness', 195, 'Mineral-rich bath salts with lavender and chamomile.', 60, 'WWS-BTH-003', true, 4.7, 31),
('Rose Geranium Body Butter', 'skincare', 340, 'Rich body butter with shea butter and rose geranium oil.', 38, 'WWS-BDY-004', false, 4.6, 15),
('Aromatherapy Diffuser', 'wellness', 580, 'Ceramic ultrasonic diffuser with mood lighting.', 18, 'WWS-DIF-005', true, 4.8, 22),
('Lavender Essential Oil 15ml', 'wellness', 165, '100% pure steam-distilled essential oil.', 55, 'WWS-EO-006', false, 4.9, 41),
('Silk Eye Mask - Champagne', 'accessories', 220, '100% mulberry silk eye mask.', 42, 'WWS-ACC-007', false, 4.7, 19),
('Bamboo Spa Headband Set', 'accessories', 145, 'Bamboo fiber headband and wristbands.', 50, 'WWS-ACC-008', false, 4.5, 12),
('Gift Voucher - R500', 'vouchers', 500, 'Digital gift voucher worth R500', 999, 'WWS-GFT-500', true, 5.0, 8),
('Gift Voucher - R1000', 'vouchers', 1000, 'Digital gift voucher worth R1000', 999, 'WWS-GFT-1000', true, 5.0, 5);

-- ============================================
-- 11. POLICIES FOR AUTHENTICATION & ACCESS
-- ============================================
-- Products: Public read, authenticated write
CREATE POLICY IF NOT EXISTS "public_read_products" ON products
  FOR SELECT TO public USING (true);
CREATE POLICY IF NOT EXISTS "authenticated_write_products" ON products
  FOR ALL TO authenticated USING (true);

-- Gallery: Public read, authenticated write
CREATE POLICY IF NOT EXISTS "public_read_gallery" ON gallery
  FOR SELECT TO public USING (true);
CREATE POLICY IF NOT EXISTS "authenticated_write_gallery" ON gallery
  FOR ALL TO authenticated USING (true);

-- Orders: Authenticated access
CREATE POLICY IF NOT EXISTS "authenticated_orders" ON orders
  FOR ALL TO authenticated USING (true);

-- Bookings: Authenticated access
CREATE POLICY IF NOT EXISTS "authenticated_bookings" ON bookings
  FOR ALL TO authenticated USING (true);

-- Payments: Authenticated access
CREATE POLICY IF NOT EXISTS "authenticated_payments" ON payments
  FOR ALL TO authenticated USING (true);

-- Admin users: Only service_role can insert
CREATE POLICY IF NOT EXISTS "allow_admin_insert" ON admins
  FOR INSERT TO service_role;

-- ============================================
-- 12. INSERT DEFAULT ADMIN USER
-- ============================================
INSERT INTO admins (email, name, role)
VALUES ('admin@womeninwellness.co.za', 'Admin', 'admin')
ON CONFLICT (email) DO NOTHING;