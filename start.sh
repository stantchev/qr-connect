#!/bin/bash
cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "Инсталиране на зависимости, само при първо стартиране..."
  npm install
  if [ $? -ne 0 ]; then
    echo ""
    echo "Инсталацията се провали. Увери се, че Node.js е инсталиран: https://nodejs.org"
    read -p "Натисни Enter, за да затвориш..."
    exit 1
  fi
fi

npm start
