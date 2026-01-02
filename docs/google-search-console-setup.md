# Google Search Console Setup Guide

This guide walks you through setting up Google Search Console for the Pine Script Strategy Backtester to monitor search performance and indexing status.

## Prerequisites

- A Google account
- Access to your domain's DNS settings OR ability to upload files to your website
- Your site published to a production domain (e.g., pinebacktester.com)

## Step 1: Access Google Search Console

1. Go to [Google Search Console](https://search.google.com/search-console)
2. Sign in with your Google account
3. Click **"Add property"**

## Step 2: Add Your Property

Choose one of two property types:

### Option A: Domain Property (Recommended)
- Enter your domain: `pinebacktester.com`
- This covers all subdomains and protocols (http/https, www/non-www)
- Requires DNS verification

### Option B: URL Prefix Property
- Enter the full URL: `https://pinebacktester.com/`
- Only covers the exact URL prefix
- Multiple verification methods available

## Step 3: Verify Ownership

### DNS Verification (for Domain Property)
1. Copy the TXT record provided by Google
2. Add it to your domain's DNS settings:
   - Type: TXT
   - Host: @ (or leave blank)
   - Value: The verification string from Google
3. Wait for DNS propagation (can take up to 48 hours)
4. Click "Verify" in Search Console

### HTML File Verification (for URL Prefix)
1. Download the HTML verification file from Google
2. Upload it to your site's public folder: `/client/public/`
3. Ensure it's accessible at `https://pinebacktester.com/google[verification-code].html`
4. Click "Verify" in Search Console

### HTML Tag Verification (Alternative)
1. Copy the meta tag provided by Google
2. Add it to `/client/index.html` in the `<head>` section:
   ```html
   <meta name="google-site-verification" content="your-verification-code" />
   ```
3. Deploy the changes
4. Click "Verify" in Search Console

## Step 4: Submit Your Sitemap

1. In Search Console, go to **Sitemaps** in the left sidebar
2. Enter your sitemap URL: `sitemap.xml`
3. Click **Submit**
4. Google will fetch and process your sitemap

Your sitemap includes these pages:
- `/` (Home) - Priority 1.0
- `/backtest` (Backtester) - Priority 0.9
- `/strategies` (My Strategies) - Priority 0.8
- `/discover` (Discover) - Priority 0.8
- `/getting-started` (Guide) - Priority 0.8
- `/history` (History) - Priority 0.7
- `/tradingview` (TradingView Partner) - Priority 0.7
- `/ninjatrader` (NinjaTrader Partner) - Priority 0.7
- `/profile` (User Profile) - Priority 0.5

## Step 5: Request Indexing (Optional)

For faster indexing of important pages:

1. Go to **URL Inspection** in the left sidebar
2. Enter a URL (e.g., `https://pinebacktester.com/`)
3. Click **Request Indexing**
4. Repeat for key pages like `/backtest` and `/getting-started`

## Step 6: Monitor Performance

After a few days, you'll see data in these sections:

### Performance Report
- Total clicks, impressions, CTR, and average position
- Top queries bringing traffic to your site
- Top pages by performance
- Filter by date, query, page, country, device

### Coverage Report
- Valid pages indexed
- Pages with warnings
- Excluded pages and reasons
- Errors preventing indexing

### Core Web Vitals
- Loading performance (LCP)
- Interactivity (FID)
- Visual stability (CLS)

## Recommended Actions

### Weekly
- Check for new indexing errors
- Review top performing queries
- Monitor Core Web Vitals

### Monthly
- Review coverage report trends
- Check for manual actions
- Analyze search appearance data

### After Major Updates
- Request re-indexing of updated pages
- Submit updated sitemap if URLs changed
- Monitor for any new errors

## Troubleshooting

### Pages Not Being Indexed
1. Check robots.txt isn't blocking the page
2. Verify the page returns 200 status code
3. Ensure page has unique, quality content
4. Check for noindex meta tags

### Sitemap Errors
1. Validate XML syntax at [XML Validator](https://www.xmlvalidation.com/)
2. Ensure all URLs return 200 status
3. Check URLs match your canonical URLs

### Verification Failing
1. Clear browser cache and try again
2. Wait for DNS propagation (up to 48 hours)
3. Ensure verification file/tag is publicly accessible

## Additional Resources

- [Google Search Console Help](https://support.google.com/webmasters)
- [Search Console Training](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [URL Inspection Tool Guide](https://support.google.com/webmasters/answer/9012289)
