/*
  # Talabat Price Comparison Schema

  ## Overview
  This migration creates the database schema for a Talabat price comparison browser extension
  that helps users compare grocery prices across different stores.

  ## New Tables

  ### `shopping_lists`
  Stores user's shopping lists with preferences
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `name` (text) - List name
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `shopping_list_items`
  Individual items in a shopping list
  - `id` (uuid, primary key)
  - `shopping_list_id` (uuid, references shopping_lists)
  - `product_name` (text) - Generic product name (e.g., "tomatoes")
  - `quantity` (decimal) - Amount needed
  - `unit` (text) - kg, g, pieces, liters, etc.
  - `preference` (text) - organic, cheapest, local, country_specific
  - `preference_detail` (text) - Additional detail like country name
  - `created_at` (timestamptz)

  ### `stores`
  Talabat stores tracked by users
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `store_name` (text) - Name of the store on Talabat
  - `store_url` (text) - Full URL to the store
  - `delivery_time` (text) - Estimated delivery time
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `products`
  Captured products from Talabat stores
  - `id` (uuid, primary key)
  - `store_id` (uuid, references stores)
  - `shopping_list_item_id` (uuid, references shopping_list_items, nullable)
  - `product_name` (text)
  - `brand` (text, nullable)
  - `price` (decimal)
  - `unit` (text) - The unit as shown on Talabat
  - `unit_price` (decimal) - Calculated price per standard unit
  - `standard_unit` (text) - Normalized unit (kg, liter, piece)
  - `origin_country` (text, nullable)
  - `is_organic` (boolean, default false)
  - `is_local` (boolean, default false)
  - `product_url` (text, nullable)
  - `image_url` (text, nullable)
  - `captured_at` (timestamptz)
  - `created_at` (timestamptz)

  ### `comparisons`
  Saved price comparisons across stores
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `shopping_list_id` (uuid, references shopping_lists)
  - `store_ids` (jsonb) - Array of store IDs compared
  - `total_prices` (jsonb) - Object with store_id: total_price
  - `missing_items` (jsonb) - Items not found in each store
  - `comparison_data` (jsonb) - Full comparison details
  - `created_at` (timestamptz)

  ## Security
  - RLS enabled on all tables
  - Users can only access their own data
  - Policies for authenticated users to manage their lists, stores, products, and comparisons
*/

-- Create shopping_lists table
CREATE TABLE IF NOT EXISTS shopping_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE shopping_lists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own shopping lists"
  ON shopping_lists FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own shopping lists"
  ON shopping_lists FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own shopping lists"
  ON shopping_lists FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own shopping lists"
  ON shopping_lists FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create shopping_list_items table
CREATE TABLE IF NOT EXISTS shopping_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_list_id uuid REFERENCES shopping_lists(id) ON DELETE CASCADE NOT NULL,
  product_name text NOT NULL,
  quantity decimal NOT NULL,
  unit text NOT NULL,
  preference text DEFAULT 'cheapest',
  preference_detail text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE shopping_list_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view items in own shopping lists"
  ON shopping_list_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
      AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create items in own shopping lists"
  ON shopping_list_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
      AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update items in own shopping lists"
  ON shopping_list_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
      AND shopping_lists.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
      AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete items in own shopping lists"
  ON shopping_list_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
      AND shopping_lists.user_id = auth.uid()
    )
  );

-- Create stores table
CREATE TABLE IF NOT EXISTS stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  store_name text NOT NULL,
  store_url text NOT NULL,
  delivery_time text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stores"
  ON stores FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own stores"
  ON stores FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own stores"
  ON stores FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own stores"
  ON stores FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid REFERENCES stores(id) ON DELETE CASCADE NOT NULL,
  shopping_list_item_id uuid REFERENCES shopping_list_items(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  brand text,
  price decimal NOT NULL,
  unit text NOT NULL,
  unit_price decimal,
  standard_unit text,
  origin_country text,
  is_organic boolean DEFAULT false,
  is_local boolean DEFAULT false,
  product_url text,
  image_url text,
  captured_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view products from own stores"
  ON products FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = products.store_id
      AND stores.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create products in own stores"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = products.store_id
      AND stores.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update products in own stores"
  ON products FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = products.store_id
      AND stores.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = products.store_id
      AND stores.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete products from own stores"
  ON products FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM stores
      WHERE stores.id = products.store_id
      AND stores.user_id = auth.uid()
    )
  );

-- Create comparisons table
CREATE TABLE IF NOT EXISTS comparisons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  shopping_list_id uuid REFERENCES shopping_lists(id) ON DELETE CASCADE NOT NULL,
  store_ids jsonb NOT NULL,
  total_prices jsonb NOT NULL,
  missing_items jsonb,
  comparison_data jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE comparisons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own comparisons"
  ON comparisons FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own comparisons"
  ON comparisons FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own comparisons"
  ON comparisons FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own comparisons"
  ON comparisons FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_shopping_lists_user_id ON shopping_lists(user_id);
CREATE INDEX IF NOT EXISTS idx_shopping_list_items_list_id ON shopping_list_items(shopping_list_id);
CREATE INDEX IF NOT EXISTS idx_stores_user_id ON stores(user_id);
CREATE INDEX IF NOT EXISTS idx_products_store_id ON products(store_id);
CREATE INDEX IF NOT EXISTS idx_products_list_item_id ON products(shopping_list_item_id);
CREATE INDEX IF NOT EXISTS idx_comparisons_user_id ON comparisons(user_id);
CREATE INDEX IF NOT EXISTS idx_comparisons_list_id ON comparisons(shopping_list_id);