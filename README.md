# 🚀 Apna Business AI
### India's Own Local Business Growth & Google Maps Dominance Platform

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Google Business Profile API](https://img.shields.io/badge/Google_API-Official_GBP-blue.svg)](https://developers.google.com/my-business)
[![Built in India](https://img.shields.io/badge/Made_With_Pride-India_🇮🇳-orange.svg)](#)

**Apna Business AI** is a full-stack, zero-external-dependency web application designed for Indian business owners, local agencies, and digital marketing consultants to dominate Google Maps search rankings, automate multi-platform social media posting, and convert local search queries into real paying customers.

---

## 🌟 Key Features

1. **Official Google OAuth 2.0 Sign-In**:
   - One-click secure sign-in using official Google OAuth (`https://www.googleapis.com/auth/business.manage`).
   - Secure offline token refresh flow.

2. **Managerial Role Access Delegation (100% Retained Ownership)**:
   - Clients grant `MANAGER` access to the operational agency (`vandanatewari83@gmail.com`).
   - Client permanently retains 100% Primary Ownership of their Google Business Profile.
   - Permissions can be revoked at any time with one click from Google Account security settings.

3. **AI-Powered Automatic Google Posts**:
   - Publishes weekly/bi-weekly updates with photos and hyper-local long-tail keywords.
   - Boosts local relevance signals for Google's 3-Pack ranking algorithm.

4. **Multi-Platform Social Media Syndication**:
   - Cross-posts curated content across Google Business Profile, Facebook, and Instagram with high-converting CTA photos and researched hashtags.

5. **Real-Time Performance Dashboard**:
   - **Phone Calls (`CALL_CLICKS`)**: Live tracking of call button clicks from Search & Maps.
   - **Direction Requests (`BUSINESS_DIRECTION_REQUESTS`)**: Driving and walking navigation queries.
   - **Website Visits (`WEBSITE_CLICKS`)**: Direct customer clicks to the official business website.
   - **Interactive SVG Performance Chart**: Real-time 7/30/90-day time-series trend analysis.

6. **High-Intent Search Queries & Keywords Analytics**:
   - Shows the exact search phrases customers use to discover the business (Discovery, Direct, and Branded).
   - Impression volume bars and percentage growth tracking.

7. **Pricing Packages Specially Designed for Indian Businesses**:
   - **Starter Package**: ₹2,400 for 3 Months (just ₹800 a month)
   - **Premium Package**: ₹4,800 for 3 Months (just ₹1,600 a month)

8. **Easily Identifiable Footer & Comprehensive Trust Sections**:
   - Interactive FAQ Section accordion.
   - Legal Terms & Privacy Policy modals adhering to the Google API Limited Use Policy.
   - Direct phone support (`+91-6389084862`) & instant WhatsApp chat button (`+91-6389084862`).
   - Registered Address: *Susuhant Golf City Lucknow , Uttar Pradesh 226030*.

---

## ⚡ Quick Start (Instant Interactive Demo)

This web application runs on standard Node.js built-ins with **zero npm dependencies required**:

### 1. Clone the repository
```bash
git clone https://github.com/<your-username>/apna-business-ai.git
cd apna-business-ai
```

### 2. Configure environment (optional for demo)
Copy the example environment file:
```bash
cp .env.example .env
```

### 3. Start the server
```bash
npm start
# or: node src/server.js
```

### 4. Open in your browser
Navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

Click **"⚡ Launch Interactive Demo"** to explore the complete live dashboard, mock locations, SVG performance charts, keywords table, and Google Posts feed.

---

## 🔑 Production Setup: Connecting Live Google Cloud OAuth

To connect real Google accounts and live Google Business Profile listings:

1. **Create a Google Cloud Project**:
   - Go to the [Google Cloud Console](https://console.cloud.google.com/).
   - Create a project (e.g. `Apna-Business-AI-Portal`).

2. **Enable Google Business Profile APIs**:
   - Go to **APIs & Services > Library** and enable:
     - `Google Business Profile Account Management API`
     - `Google Business Profile Information API`
     - `Google Business Profile Performance API`

3. **Configure OAuth Consent Screen**:
   - Go to **APIs & Services > OAuth consent screen** (External).
   - Add scope: `https://www.googleapis.com/auth/business.manage`, `email`, `profile`, `openid`.

4. **Create OAuth Client Credentials**:
   - Go to **APIs & Services > Credentials > Create Credentials > OAuth client ID** (Web application).
   - Authorized JavaScript origins: `http://localhost:3000` (or your domain).
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`.

5. **Save Credentials**:
   - Enter your `Client ID` and `Client Secret` in the `.env` file or directly in the application's configuration modal.

---

## 📁 Project Architecture

```
apna-business-ai/
├── public/
│   ├── css/
│   │   └── styles.css          # Cyber-luminous dark theme styling
│   ├── js/
│   │   └── app.js              # Dashboard client logic & SVG chart engine
│   ├── images/
│   │   ├── hero-maps-growth.jpg            # 3D Hero product showcase
│   │   ├── feature-gmb-posts.jpg           # GMB Posts visual
│   │   ├── feature-social-media.jpg        # Social syndication visual
│   │   ├── feature-profile-optimization.jpg# Profile optimization visual
│   │   ├── feature-competitor-radar.jpg    # Competitor research visual
│   │   └── feature-live-analytics.jpg      # Live tracking visual
│   ├── index.html              # High-converting landing page
│   └── dashboard.html          # Performance & manager dashboard
├── src/
│   ├── server.js               # Pure Node.js HTTP server & static streamer
│   ├── config.js               # Environment & OAuth scopes configuration
│   ├── googleAuth.js           # Google OAuth 2.0 handshake & token manager
│   ├── gmbApi.js               # Google Business Profile API client
│   ├── db.js                   # Lightweight JSON file database
│   └── mockData.js             # Realistic mock data for offline demo sandbox
├── data/
│   └── .gitkeep                # Preserves database directory in Git
├── .env.example                # Safe environment template
├── .gitignore                  # Prevents secrets leakage
├── package.json                # Project manifest
├── test_units.js               # Comprehensive automated test suite
└── README.md                   # Complete documentation
```

---

## 🧪 Running Automated Tests

Run the built-in test suite to verify configuration, OAuth URL generation, database persistence, calculation algorithms, and frontend assets:

```bash
npm test
# or: node test_units.js
```

---

## 📞 Support & Inquiries

* **Business Name**: Apna Business AI
* **Phone Number**: `+91-6389084862`
* **WhatsApp Support**: `+91-6389084862`
* **Address**: Susuhant Golf City Lucknow , Uttar Pradesh 226030
* **Agency Manager Email**: `vandanatewari83@gmail.com`

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
