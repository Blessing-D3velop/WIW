# E-commerce Integration Guide for Women in Wellness Spa

## 📁 Files Included

This zip contains all the files needed to add e-commerce functionality to your spa website.

### Store Files (put in your root directory)
1. **store.html** - The store page (visit: `yoursite.co.za/store.html`)
2. **store.css** - Styles for the store
3. **store.js** - JavaScript for store functionality
4. **products.json** - Product catalog with 12 sample spa products

### Admin Files (put in your root directory)
5. **admin.html** - Admin dashboard (visit: `yoursite.co.za/admin.html`)
6. **admin.css** - Styles for admin dashboard
7. **admin.js** - JavaScript for admin functionality

### Backend/API Files
8. **api-integration.js** - Express.js API routes for PayFast and Supabase
9. **payfast-notify.js** - PayFast notification handler

## 🚀 Quick Setup

### Step 1: Upload Files
Copy all files to your website's root directory (same place as index.html).

### Step 2: Update Your Navigation
In `index.html`, find the navigation section and add a "Store" link:

```html
<!-- Find this section around line 405-412 -->
<nav aria-label="Main navigation"><ul>
  <li><a href="#home" class="nav-link active" data-section="home">Home</a></li>
  <li><a href="#about" class="nav-link" data-section="about">About</a></li>
  <li><a href="#treatments" class="nav-link" data-section="treatments">Treatments</a></li>
  <!-- ADD THIS LINE: -->
  <li><a href="store.html" class="nav-link" data-section="store">Store</a></li>
  <li><a href="#gallery" class="nav-link" data-section="gallery">Gallery</a></li>
  <li><a href="#reviews" class="nav-link" data-section="reviews">Reviews</a></li>
  <li><a href="#booking" class="nav-link" data-section="booking">Booking</a></li>
  <li><a href="#faq" class="nav-link" data-section="faq">FAQ</a></li>
</ul></nav>
```

Also add the Store link to your mobile menu (around line 421-428):
```html
<a href="#home">Home</a>
<a href="#about">About</a>
<a href="#treatments">Treatments</a>
<!-- ADD THIS LINE: -->
<a href="store.html">Store</a>
<a href="#gallery">Gallery</a>
<a href="#reviews">Reviews</a>
<a href="#booking">Booking</a>
<a href="#faq">FAQ</a>
<a href="#contact">Contact</a>
```

### Step 3: Add Store Scripts to index.html
At the bottom of `index.html`, before `</body>`, add:
```html
<script src="products.json"></script>
<script src="store.js"></script>
```

### Step 4: Configure Environment Variables
In your Vessel hosting environment, add:

**PayFast:**
```
PAYFAST_MERCHANT_ID=your_merchant_id_from_payfast
PAYFAST_MERCHANT_KEY=your_merchant_key_from_payfast
PAYFAST_PASSPHRASE=your_secure_passphrase
PAYFAST_SANDBOX=true  # Set to false for live payments
```

**Supabase:**
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_role_key
```

### Step 5: Add CSS to styles.css
At the end of `styles.css`, add:
```css
/* Store page styles - copy from store.css */
/* (Or include store.css in your HTML head) */
```

## 🔧 How It Works

### Products Page (`store.html`)
- Shows all products from products.json
- Filterable by category (Skincare, Wellness, Accessories, Gift Vouchers)
- Sortable by price, rating, featured
- Click any product for detailed view with quantity selector
- Add to cart button adds item to localStorage cart
- Cart appears in the header button

### Admin Dashboard (`admin.html`)
Protect with authentication - this is a basic version. For production:
- Add login page
- Implement Supabase auth
- Add admin user roles

### Booking Payment Integration
To integrate the R200 booking fee:

In your booking form (`script.js` around line 183-218), replace the WhatsApp message with:

```javascript
// NEW: Open PayFast booking payment modal
const bookingData = {
  name: data.get('name'),
  phone: data.get('phone'),
  email: data.get('email'),
  service: data.get('service'),
  date: data.get('date'),
  time: data.get('time'),
  notes: data.get('notes')
};

// This opens the R200 PayFast payment modal
openBookingPayment(bookingData);
```

### API Files
The `api-integration.js` and `payfast-notify.js` files are for your backend.
If you're using Vessel with Express:

```javascript
// In your main server file
const { setupStoreRoutes, setupCheckoutRoutes, setupPayFastRoutes } = require('./api-integration');

setupStoreRoutes(app);
setupCheckoutRoutes(app);
setupPayFastRoutes(app);
```

## 🎨 Design Consistency
All styles match your existing spa design:
- Primary colors: Sage (#798275) and Dark Sage (#5B6359)
- Fonts: Cormorant Garamond for headings, Jost for body
- Same hover effects, button styles, and animations

## 📱 Mobile Responsive
All pages are fully responsive and work on mobile devices.

## 🔒 Security Notes
- PayFast credentials are NEVER stored in client files
- They're read from environment variables at runtime
- Signatures are generated on the server side

## 🆘 Need Help?
1. Check that all files are in the same directory
2. Make sure PayFast credentials are correct
3. Verify Supabase rules allow the operations you need
4. Test in sandbox mode first (`PAYFAST_SANDBOX=true`)

## Next Steps
1. Replace product images with your own spa photos
2. Add more products to products.json
3. Configure admin authentication
4. Set up email notifications
5. Go live with PayFast (set `PAYFAST_SANDBOX=false`)