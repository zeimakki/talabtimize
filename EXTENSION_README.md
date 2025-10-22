# Talabat Price Comparison Browser Extension

A Chrome extension that helps you compare grocery prices across different Talabat stores to find the best deals.

## Features

- **Shopping Lists**: Create shopping lists with specific preferences (cheapest, organic, local, country-specific)
- **Product Capture**: Automatically capture product information from Talabat store pages
- **Price Comparison**: Compare prices across up to 5 stores simultaneously
- **Smart Matching**: Automatically matches products based on your preferences
- **Missing Items Tracking**: See which items are unavailable at each store
- **Delivery Time**: Track estimated delivery times for each store

## Installation

### Install the Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in the top right)
3. Click "Load unpacked"
4. Select the `extension` folder from this project

The extension icon should now appear in your Chrome toolbar.

## How to Use

### 1. Create an Account

1. Click the extension icon in your toolbar
2. Sign up with your email and password
3. This creates your secure account backed by Supabase

### 2. Create a Shopping List

1. Go to the "Shopping List" tab
2. Click "+ New List"
3. Add items with:
   - Product name (e.g., "tomatoes")
   - Quantity and unit (kg, g, pieces, liters, ml)
   - Preference:
     - **Cheapest**: Finds the lowest price
     - **Organic**: Prioritizes organic products
     - **Local**: Prioritizes locally sourced products
     - **From Specific Country**: Specify country of origin

### 3. Capture Products from Talabat Stores

1. Navigate to a Talabat grocery store page (e.g., Carrefour, Spinneys, etc.)
2. Click the extension icon
3. Go to the "Capture" tab
4. Click "Start Capture Mode"
5. Products on the page will be highlighted
6. Click on products to capture their information
7. Click "Save & Exit" when done
8. Repeat for each store you want to compare (up to 5 stores)

### 4. Compare Prices

1. Go to the "Compare" tab
2. Select your shopping list
3. Check the stores you want to compare (up to 5)
4. Click "Compare Prices"
5. View results:
   - Best store highlighted with total price
   - Completeness percentage for each store
   - Missing items listed
   - Delivery times displayed

## Tips

- **Capture from Multiple Stores**: Visit 3-5 different grocery stores on Talabat and capture products to get meaningful comparisons
- **Use Specific Names**: When creating shopping list items, use specific product names (e.g., "cherry tomatoes" instead of just "tomatoes")
- **Set Preferences**: Use preferences to match your shopping priorities (organic, local, cheapest, etc.)
- **Check Completeness**: Sometimes a cheaper store might be missing items - check the completeness percentage
- **Update Regularly**: Product prices change - recapture products periodically to keep comparisons accurate

## Technical Details

- **Database**: Uses Supabase for secure data storage
- **Authentication**: Email/password authentication with row-level security
- **Data Storage**: All your lists, preferences, and captured products are stored securely
- **Privacy**: Your data is only accessible by you

## Supported Talabat Regions

The extension works on all Talabat domains:
- UAE: www.talabat.com/uae
- Kuwait: www.talabat.com/kuwait
- Saudi Arabia: www.talabat.com/saudi-arabia
- And other Talabat regions

## Limitations

- Product detection is automatic but not perfect - you may need to manually verify captured products
- Delivery times need to be manually updated if they change
- The extension captures visible products only - you may need to scroll through store pages
- Maximum 5 stores can be compared at once

## Troubleshooting

**Extension icon doesn't appear:**
- Make sure you loaded the extension folder correctly
- Check that Developer mode is enabled in chrome://extensions/

**Can't capture products:**
- Make sure you're on a Talabat grocery store page
- Some stores may have different page structures - the extension tries its best to detect products

**Login issues:**
- Check your internet connection
- Verify your email and password are correct
- Try signing up if you're a new user

**Comparison not working:**
- Make sure you've captured products from at least one store
- Check that your shopping list has items
- Verify you've selected stores and a shopping list before comparing

## Future Enhancements

Potential features for future versions:
- Export comparison results
- Price history tracking
- Automatic notifications when prices drop
- Barcode scanning
- Recipe-based shopping lists
- Budget tracking

## Support

For issues or questions, check the extension's GitHub repository or contact the developer.
