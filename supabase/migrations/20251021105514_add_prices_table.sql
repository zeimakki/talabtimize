/*
  # Add Prices Table for Product Capture

  ## Overview
  This migration creates a dedicated `prices` table to store captured product prices
  from various stores, linked to shopping list items for comparison.

  ## New Tables

  ### `prices`
  Stores captured product prices from stores
  - `id` (uuid, primary key)
  - `item_id` (uuid, references shopping_list_items) - The shopping list item this price is for
  - `store_id` (uuid, references stores) - Which store this price is from
  - `price` (decimal) - The product price
  - `unit` (text) - The unit (kg, pieces, etc.)
  - `quantity` (decimal) - The quantity
  - `product_name` (text) - The actual product name from the store
  - `product_url` (text, nullable) - URL to the product
  - `image_url` (text, nullable) - Product image URL
  - `captured_at` (timestamptz) - When this was captured
  - `created_at` (timestamptz)

  ## Security
  - RLS enabled
  - Users can only access prices for their own shopping list items
*/

CREATE TABLE IF NOT EXISTS prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES shopping_list_items(id) ON DELETE CASCADE NOT NULL,
  store_id uuid REFERENCES stores(id) ON DELETE CASCADE NOT NULL,
  price decimal NOT NULL,
  unit text NOT NULL DEFAULT 'pieces',
  quantity decimal NOT NULL DEFAULT 1,
  product_name text NOT NULL,
  product_url text,
  image_url text,
  captured_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view prices for own list items"
  ON prices FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_list_items sli
      JOIN shopping_lists sl ON sli.shopping_list_id = sl.id
      WHERE sli.id = prices.item_id
      AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create prices for own list items"
  ON prices FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM shopping_list_items sli
      JOIN shopping_lists sl ON sli.shopping_list_id = sl.id
      WHERE sli.id = prices.item_id
      AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update prices for own list items"
  ON prices FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_list_items sli
      JOIN shopping_lists sl ON sli.shopping_list_id = sl.id
      WHERE sli.id = prices.item_id
      AND sl.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM shopping_list_items sli
      JOIN shopping_lists sl ON sli.shopping_list_id = sl.id
      WHERE sli.id = prices.item_id
      AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete prices for own list items"
  ON prices FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_list_items sli
      JOIN shopping_lists sl ON sli.shopping_list_id = sl.id
      WHERE sli.id = prices.item_id
      AND sl.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_prices_item_id ON prices(item_id);
CREATE INDEX IF NOT EXISTS idx_prices_store_id ON prices(store_id);