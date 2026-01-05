#!/bin/bash
# Compare current catalog output with golden snapshot
# Usage: ./compare.sh

SNAPSHOT_DIR="$(dirname "$0")"
CATALOG_DIR="$SNAPSHOT_DIR/../../../catalog"

echo "Comparing catalog output with golden snapshot..."
echo ""

for file in software-products.json software-vendors.json software-alternatives.json; do
  if diff -q "$CATALOG_DIR/$file" "$SNAPSHOT_DIR/$file" > /dev/null 2>&1; then
    echo "✅ $file: IDENTICAL"
  else
    echo "❌ $file: DIFFERENT"
    echo "   Run: diff $CATALOG_DIR/$file $SNAPSHOT_DIR/$file | head -20"
  fi
done
