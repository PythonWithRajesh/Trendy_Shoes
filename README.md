# ListedShoes

ListedShoes is a Django-based luxury footwear marketplace and multi-vendor boutique subscription platform that connects sneakerheads and collectors with verified independent footwear boutiques, featuring on-demand shoe ordering, multi-tier SaaS boutique subscriptions, Cashfree online payments & Cash on Delivery (COD), coupon management, live 5-stage order tracking, and dedicated portals for Customers (Buyers), Boutique Sellers, and Platform Administrators.

## Project Features

- **User Roles & Security:** Dedicated portals for Customer (Buyer), Boutique Seller, and Platform Administrator with strict role-based access control.
- **Footwear Catalog & Archive:** Curated luxury and collectible sneaker listings with brands, colorways, condition grading (Deadstock / Mint), size matrix (UK 7 to 11), and authenticity verification badges.
- **Multi-Tenant Boutique SaaS:** Subscription plans (Starter Free, Growth Pro, Enterprise Elite) with boutique storefronts, customizable subdomains, and commission-free limits.
- **Dynamic Cart & Checkout:** Real-time shopping cart with automated GST tax calculation, coupon validation (flat and percentage discounts), and guest-to-user cart synchronization.
- **Payment Processing:** Integrated with Cashfree Payment Gateway (UPI, Credit/Debit Cards, Netbanking) alongside Cash on Delivery (COD) options and automated refund handling.
- **Live 5-Stage Order Tracking:** Real-time milestone tracker (Order Placed, Processing, Dispatched, Out for Delivery, Delivered) with instant PDF invoice downloads.
- **Customer Reviews & Ratings:** 5-star customer feedback and photo review system with "Verified Buyer" authenticity badges.
- **Dedicated Seller Portal:** Vendor dashboard for catalog management, shoe stock adjustments, shipping label generation, order fulfillment, and earnings analytics.
- **Master Admin Control Center:** Centralized administration for shop verification, catalog restock, inquiry resolution, return requests, and financial payout disbursements.
- **Authentication & Security:** 2-step registration with 6-digit email OTP verification, password hashing, and secure password reset workflows.

## Setup Commands

### Clone Repository

```bash
git clone https://github.com/brainybeamGit/ListedShoes-Django-P1.git
cd ListedShoes-Django-P1
```

### Installation on macOS/Linux

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
cp .env.example .env

# Run database migrations
python manage.py migrate

# Load initial catalog products and subscription plans
python manage.py seed_catalog
python manage.py seed_saas_data

# Start development server
python manage.py runserver
```

### Installation on Windows

```powershell
# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
Copy-Item .env.example .env

# Run database migrations
python manage.py migrate

# Load initial catalog products and subscription plans
python manage.py seed_catalog
python manage.py seed_saas_data

# Start development server
python manage.py runserver
```

## Local Server

http://127.0.0.1:8000/

## Credentials

- **User:-** admin
- **Email:-** [admin@listedshoes.com](mailto:admin@listedshoes.com) / [admin123@gmail.com](mailto:admin123@gmail.com)
- **Password:-** admin123

## Test User Credentials

| Role | Username / Email | Password |
| :--- | :--- | :--- |
| **Platform Administrator** | `admin` / `admin@listedshoes.com` | `admin123` |
| **Boutique Seller** | `seller@example.com` | `seller123` |
| **Boutique Seller** | `ravan123@gmail.com` | `123456` |
| **Customer (Buyer)** | `buyer@example.com` | `buyer123` |

## Screenshots

### 1. Home Page
![Home Page](docs/Images/01-home-page.png)

### 2. Login Page
![Login Page](docs/Images/02-login-page.png)

### 3. Boutique Seller Management Portal
![Boutique Seller Management Portal](docs/Images/03-seller-management-portal.png)

### 4. Master Custom Admin Dashboard
![Master Custom Admin Dashboard](docs/Images/04-master-admin-dashboard.png)

