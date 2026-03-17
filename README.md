# L1FT Remastered 🚀

**L1FT Remastered** is a cutting-edge web application designed to analyze facial aesthetics using advanced AI and computer vision. Built with Next.js, Firebase, and MediaPipe, it provides detailed, God-tier feedback on facial symmetry, jawline sharpness, skin quality, and overall facial ratios. 

## ✨ Features

- **Local AI Processing**: Utilizes Google's `@mediapipe/tasks-vision` for completely local, in-browser facial landmark detection. Images are processed securely on the client's machine.
- **Biometric Analysis**: Detailed scoring system across four key metrics:
  - Jawline Definition
  - Eye Symmetry
  - Facial Proportions (Width vs Height)
  - Skin Quality Estimate
- **Aesthetic Tiers**: Categorizes users into tiers (e.g., God Tier, Model Tier, Normie) based on comprehensive biometric data.
- **Actionable 30-Day Plan**: Generates custom, week-by-week improvement protocols (Mewing, hydration, sleeping habits) tailored to your specific facial structure.
- **Secure Authentication**: Integrated with Firebase Authentication (Google & Email/Password).
- **Scan History Gallery**: Saves past scans either locally via `localStorage` (for guests) or securely in Firestore (for authenticated users) so you can track your aesthetic evolution.

## 🛠️ Technology Stack

- **Frontend Framework**: [Next.js 15](https://nextjs.org/) (App Directory)
- **UI Library**: [React 19](https://react.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) & [Framer Motion](https://www.framer.com/motion/)
- **AI / Computer Vision**: [@mediapipe/tasks-vision](https://developers.google.com/mediapipe)
- **Database & Auth**: [Firebase](https://firebase.google.com/) (Firestore & Authentication)
- **State Management**: [Zustand](https://github.com/pmndrs/zustand)

## 🔒 Security & Privacy

Privacy is a core component of L1FT Remastered:
- **No API Data Leaks**: Facial analysis happens 100% locally in your browser using WASM models. Your raw face data is never sent to a remote API for processing.
- **Environment Variables**: All Firebase configuration keys are securely loaded via `.env.local` variables.

## 🚀 Getting Started

### Prerequisites

Ensure you have Node.js installed. We recommend using npm to manage dependencies.

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/l1ft-remastered.git
   cd l1ft-remastered
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Environment Setup:**
   Create a `.env.local` file in the root directory and add your Firebase configurations:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) with your browser to see the application in action.

## 📜 Scripts

- `npm run dev`: Starts the Next.js development server.
- `npm run build`: Builds the app for production.
- `npm run start`: Starts the production server.
- `npm run lint`: Runs ESLint for code formatting/errors.

## 🎨 Design Philosophy

L1FT Remastered uses a sleek, modern UI with "glassmorphism" effects, smooth particle animations, and a responsive layout designed to create a premium, alpha-tier experience. 

---
*Elevate your aesthetic evolution with L1FT.*
"# l1ft-real-" 
