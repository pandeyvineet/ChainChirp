#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🔧 Fixing ChainChirp development issues...\n');

function runCommand(command, description, options = {}) {
    console.log(`📦 ${description}...`);
    try {
        execSync(command, { stdio: 'inherit', ...options });
        console.log(`✅ ${description} completed\n`);
        return true;
    } catch (error) {
        console.log(`❌ ${description} failed: ${error.message}\n`);
        return false;
    }
}

// Fix 1: Clear node_modules and reinstall to fix dependency issues
console.log('🧹 Cleaning and reinstalling dependencies...\n');

// Clean root
if (fs.existsSync('node_modules')) {
    console.log('Removing root node_modules...');
    runCommand('rmdir /s /q node_modules', 'Removing root node_modules', { shell: true });
}
if (fs.existsSync('package-lock.json')) {
    fs.unlinkSync('package-lock.json');
}

// Clean frontend
if (fs.existsSync('frontend/node_modules')) {
    console.log('Removing frontend node_modules...');
    runCommand('rmdir /s /q frontend\\node_modules', 'Removing frontend node_modules', { shell: true });
}
if (fs.existsSync('frontend/package-lock.json')) {
    fs.unlinkSync('frontend/package-lock.json');
}

// Clean backend
if (fs.existsSync('backend/node_modules')) {
    console.log('Removing backend node_modules...');
    runCommand('rmdir /s /q backend\\node_modules', 'Removing backend node_modules', { shell: true });
}
if (fs.existsSync('backend/package-lock.json')) {
    fs.unlinkSync('backend/package-lock.json');
}

// Reinstall dependencies
console.log('\n📦 Reinstalling dependencies...\n');

runCommand('npm install', 'Installing root dependencies');
runCommand('cd frontend && npm install', 'Installing frontend dependencies');
runCommand('cd backend && npm install', 'Installing backend dependencies');

// Fix 2: Update frontend dependencies to fix ESBuild issue
console.log('🔄 Updating frontend dependencies to fix ESBuild issues...\n');

runCommand('cd frontend && npm update @vitejs/plugin-react vite', 'Updating Vite and React plugin');

// Fix 3: Create environment files if they don't exist
console.log('📝 Setting up environment files...\n');

// Root .env
if (!fs.existsSync('.env') && fs.existsSync('.env.example')) {
    fs.copyFileSync('.env.example', '.env');
    console.log('✅ Created root .env file');
}

// Backend .env
if (!fs.existsSync('backend/.env') && fs.existsSync('backend/.env.example')) {
    fs.copyFileSync('backend/.env.example', 'backend/.env');
    console.log('✅ Created backend .env file');
}

// Frontend .env
if (!fs.existsSync('frontend/.env') && fs.existsSync('frontend/.env.example')) {
    fs.copyFileSync('frontend/.env.example', 'frontend/.env');
    console.log('✅ Created frontend .env file');
}

// Fix 4: Update TypeScript configuration for better compatibility
console.log('\n🔧 Updating TypeScript configurations...\n');

// Update backend tsconfig.json
const backendTsConfig = {
    "compilerOptions": {
        "target": "ES2020",
        "module": "commonjs",
        "lib": ["ES2020"],
        "outDir": "./dist",
        "rootDir": "./src",
        "strict": true,
        "esModuleInterop": true,
        "skipLibCheck": true,
        "forceConsistentCasingInFileNames": true,
        "resolveJsonModule": true,
        "declaration": true,
        "declarationMap": true,
        "sourceMap": true,
        "noUnusedLocals": false,
        "noUnusedParameters": false,
        "exactOptionalPropertyTypes": false,
        "noImplicitReturns": true,
        "noFallthroughCasesInSwitch": true,
        "moduleResolution": "node",
        "allowSyntheticDefaultImports": true,
        "experimentalDecorators": true,
        "emitDecoratorMetadata": true
    },
    "include": ["src/**/*"],
    "exclude": ["node_modules", "dist", "**/*.test.ts", "**/*.spec.ts"]
};

fs.writeFileSync('backend/tsconfig.json', JSON.stringify(backendTsConfig, null, 2));
console.log('✅ Updated backend TypeScript configuration');

// Fix 5: Add package.json scripts for easier development
console.log('\n📝 Adding development scripts...\n');

const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// Add fix script
packageJson.scripts = {
    ...packageJson.scripts,
    "fix:dev": "node scripts/fix-dev-issues.js",
    "dev:clean": "npm run clean && npm run fix:dev && npm start",
    "dev:reset": "npm run fix:dev && npm run compile && npm start"
};

fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2));
console.log('✅ Added development scripts to package.json');

// Fix 6: Compile contracts to ensure everything is ready
console.log('\n🔨 Compiling smart contracts...\n');
runCommand('npm run compile', 'Compiling smart contracts');

console.log('🎉 Development issues fixed! Try running "npm start" again.\n');

console.log('🚀 Quick commands:');
console.log('  npm start           - Start both frontend and backend');
console.log('  npm run dev:clean   - Clean everything and start fresh');
console.log('  npm run fix:dev     - Run this fix script again');
console.log('  npm run compile     - Compile smart contracts');
console.log('');

console.log('📚 If you still have issues, check:');
console.log('  - TROUBLESHOOTING.md');
console.log('  - Make sure all .env files are configured');
console.log('  - Try running "npm run dev:clean" for a complete reset');