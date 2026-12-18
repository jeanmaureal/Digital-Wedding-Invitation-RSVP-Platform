-- Allow optional background music audio uploads in the wedding-assets bucket.

UPDATE storage.buckets
SET allowed_mime_types = ARRAY(
  SELECT DISTINCT mime_type
  FROM unnest(
    coalesce(allowed_mime_types, ARRAY[]::text[]) ||
    ARRAY[
      'audio/mpeg',
      'audio/mp4',
      'audio/x-m4a',
      'audio/ogg',
      'audio/wav',
      'audio/webm',
      'audio/aac'
    ]::text[]
  ) AS mime_type
  ORDER BY mime_type
)
WHERE id = 'wedding-assets';
