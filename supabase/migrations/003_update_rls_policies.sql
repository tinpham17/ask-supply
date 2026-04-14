-- Update RLS policies to remove demo user workaround

-- Drop and recreate conversation policies
DROP POLICY IF EXISTS "Users can read their own conversations" ON conversations;
CREATE POLICY "Users can read their own conversations" ON conversations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own conversations" ON conversations;
CREATE POLICY "Users can create their own conversations" ON conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own conversations" ON conversations;
CREATE POLICY "Users can update their own conversations" ON conversations
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own conversations" ON conversations;
CREATE POLICY "Users can delete their own conversations" ON conversations
  FOR DELETE USING (auth.uid() = user_id);

-- Drop and recreate query_history policies
DROP POLICY IF EXISTS "Users can read query history for their conversations" ON query_history;
CREATE POLICY "Users can read query history for their conversations" ON query_history
  FOR SELECT USING (
    auth.uid() = user_id OR
    conversation_id IN (
      SELECT id FROM conversations WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert query history for their conversations" ON query_history;
CREATE POLICY "Users can insert query history for their conversations" ON query_history
  FOR INSERT WITH CHECK (auth.uid() = user_id);
