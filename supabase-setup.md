# Supabase Setup Guide for Women in Wellness Spa E-commerce

## 📋 Prerequisites
1. Supabase account (https://supabase.com)
2. PayFast merchant credentials
3. Basic Node.js knowledge (for local dev) or Vessel configuration

---

## 🔧 Step 1: Create a New Supabase Project

1. Go to https://supabase.com
2. Sign in or create an account
3. Click "New project"
4. Project name: `women-in-wellness-spa` (or your preferred name)
5. Set a strong database password
6. Select your region (closest to South Africa is `Johannesburg`)
7. Click "Create new project"

---

## 📊 Step 2: Create Database Tables

Run this SQL in the Supabase SQL editor (`SQL` → `Run`):

\`\`\`sql
-- Enable Row Level Security
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Create Products Table
CREATE TABLE products (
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

-- Create Gallery Table
CREATE TABLE gallery (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT,
  description TEXT,
  category TEXT,
  tags TEXT[],
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Orders Table
CREATE TABLE orders (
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

-- Create Bookings Table (for R200 booking fee)
CREATE TABLE bookings (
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

-- Create Payments Table (transaction log)
CREATE TABLE payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  referenceId TEXT NOT NULL,
  paymentId TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL,
  method TEXT NOT NULL,
  customerEmail TEXT,
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Admin Users Table
CREATE TABLE admins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  role TEXT DEFAULT 'admin',
  createdAt TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default admin (change password after first login!)
INSERT INTO admins (email, name, role) 
VALUES ('admin@womeninwellness.co.za', 'Admin', 'admin');
\`\`\`

---

## 🔐 Step 3: Set Up Authentication

### Enable Email Password Authentication

1. Go to **Supabase Dashboard** → **Authentication** → **Settings**
2. Scroll to **Email Passwords**
3. Toggle **Enable** to `ON`
4. Click **Save**

### Configure Email Settings (Optional but recommended)

1. Go to **Authentication** → **Policies** → **Email Settings**
2. Set your spa email: `bookings@womeninwellness.co.za`
3. Set a reply-to email

---

## 🔒 Step 4: Configure Storage for Gallery Images

### Create Storage Bucket

1. Go to **Storage** in Supabase Dashboard
2. Click **Create bucket**
3. Bucket name: `spa-gallery`
4. Leave "Public" unchecked (we'll handle public access via signed URLs or service key)
5. Click **Create**

### Set Storage Policies

Go to **Storage** → `spa-gallery` → **Policies** and add:

**Insert Policy:**
\`\`\`sql
CREATE POLICY "Allow authenticated users to insert files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'spa-gallery');
\`\`\`

**Select Policy:**
\`\`\`sql
CREATE POLICY "Allow authenticated users to select files"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'spa-gallery');
\`\`\`

**Update Policy:**
\`\`\`sql
CREATE POLICY "Allow authenticated users to update files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'spa-gallery');
\`\`\`

**Delete Policy:**
\`\`\`sql
CREATE POLICY "Allow authenticated users to delete files"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'spa-gallery');
\`\`\`

**Select (public) Policy - for gallery display:**
\`\`\`sql
CREATE POLICY "Allow public read access"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'spa-gallery'
);
\`\`\`

---

## 🔓 Step 5: Set Up Row Level Security (RLS)

### For Public Tables (Products, Gallery)

Go to **Authentication** → **Policies** and add policies for each table:

**Products (read):**
\`\`\`sql
CREATE POLICY "Allow public read for products"
ON products
FOR SELECT
USING (true);
\`\`\`

**Products (write - admin only):**
\`\`\`sql
CREATE POLICY "Allow admin write for products"
ON products
FOR ALL
TO authenticated
USING (true);
\`\`\`

**Gallery (read):**
\`\`\`sql
CREATE POLICY "Allow public read for gallery"
ON gallery
FOR SELECT
USING (true);
\`\`\`

**Orders:**
\`\`\`sql
CREATE POLICY "Allow authenticated read/write for orders"
ON orders
FOR ALL
TO authenticated
USING (true);
\`\`\`

**Bookings:**
\`\`\`sql
CREATE POLICY "Allow authenticated read/write for bookings"
ON bookings
FOR ALL
TO authenticated
USING (true);
\`\`\`

**Payments:**
\`\`\`sql
CREATE POLICY "Allow authenticated read/write for payments"
ON payments
FOR ALL
TO authenticated
USING (true);
\`\`\`

---

## 🔑 Step 6: Get Your API Keys

1. Go to **Supabase Dashboard** → **Settings** → **API**
2. Copy:
   - **anon public** key → `SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_KEY` (keep this secret!)
3. **URL** → Copy the project URL

---

## ⚙️ Step 7: Set Environment Variables (Vessel)

In your Vessel project, create/update `.env` file:

\`\`\`bash
# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_KEY=your_service_key_here

# PayFast Configuration
PAYFAST_MERCHANT_ID=your_merchant_id
PAYFAST_MERCHANT_KEY=your_merchant_key
PAYFAST_PASSPHRASE=your_passphrase
PAYFAST_SANDBOX=true  # Set to false for production

# App Configuration
NEXT_PUBLIC_SITE_URL=https://www.womeninwellspa.co.za
\`\`\`

---

## 📸 Step 8: Test Image Upload

### Using JavaScript:

\`\`\`javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
)

// Upload image
async function uploadImage(file) {
  const fileExt = file.name.split('.').pop()
  const fileName = `${Date.now()}-${Math.random()}.${fileExt}`
  const filePath = `gallery/${fileName}`

  const { data, error } = await supabase.storage
    .from('spa-gallery')
    .upload(filePath, file)

  if (error) throw error

  // Get public URL (for authenticated requests)
  const { data: { publicUrl } } = supabase.storage
    .from('spa-gallery')
    .getPublicUrl(filePath)

  return publicUrl
}

// Save to database
async function saveGalleryImage(url, title) {
  const { data, error } = await supabase
    .from('gallery')
    .insert([{ url, title }])

  if (error) throw error
  return data
}
\`\`\`

---

## 🔐 Step 9: Create Admin User

Run this SQL to create an admin account:

\`\`\`sql
-- Use Supabase Auth to create the admin user
-- In Supabase Dashboard: Authentication → Users → Add user
-- Email: admin@womeninwellness.co.za
-- Password: Choose a strong password

-- Or use the API:
INSERT INTO admins (email, name, role) 
VALUES ('admin@womeninwellness.co.za', 'Admin', 'admin');
\`\`\`

---

## ✅ Step 10: Verify Setup

1. Test products query:
\`\`\`sql
SELECT * FROM products LIMIT 5;
\`\`\`

2. Test file upload:
\`\`\`bash
# In your terminal, test with curl:
curl -X POST 'https://your-project.supabase.co/storage/v1/object/spa-gallery/test.jpg' \
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \
  -F "file=@test.jpg"
\`\`\`

3. Check Storage section in dashboard - you should see uploads

---

## 🚨 Troubleshooting

### Issue: "Column already exists"
- Tables may already exist from previous attempts
- Use `IF NOT EXISTS` in CREATE statements

### Issue: Images not showing
- Check bucket policies allow public SELECT
- Verify file paths are correct
- Check file size limits (5MB default max)

### Issue: Auth blocked
- Verify "Email Password" auth is enabled
- Check row level security policies allow read access

### Issue: Permission denied
- Ensure you're using the correct API key
- Check if using authenticated vs anonymous client

---

## 📁 Files to Add to Supabase Storage

For the admin gallery, you'll need images like:
- Treatment room photos
- Product shots
- Team photos
- Amenities photos

Upload these via the admin interface or directly to the storage bucket.

---

## 🔗 Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Storage Guide](https://supabase.com/docs/guides/storage)
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [PayFast Integration Guide](https://payfast.co.za/pages/integration-guide)