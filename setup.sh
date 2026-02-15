#!/bin/bash

# API Caching Discovery Challenge Setup
# Activity 08: Optimize performance with intelligent caching

echo "🎯 Setting up API Caching Discovery Challenge..."
echo ""

if [ ! -f "index.html" ]; then
    echo "❌ Error: Please run this script from the activity-08-caching directory"
    exit 1
fi

echo "📚 Discovery Challenge Overview:"
echo "   🎯 Master API caching strategies and performance optimization"
echo "   ⚡ Focus: Caching patterns, performance metrics, optimization"
echo "   🔬 Method: Performance analysis and improvement"
echo ""

echo "🎓 DISCOVERY LEARNING OBJECTIVES:"
echo "   1. Research different caching strategies (localStorage, sessionStorage, memory)"
echo "   2. Explore cache invalidation and TTL patterns"
echo "   3. Investigate performance measurement techniques"
echo "   4. Master cache-first vs network-first strategies"
echo "   5. Build intelligent caching systems"
echo ""

if command -v python3 &> /dev/null; then
    echo "🚀 Starting server at: http://localhost:8000"
    python3 -m http.server 8000
else
    echo "❌ Python not found. Use VS Code Live Server or similar."
fi

echo "✨ Master performance optimization! 🎯"