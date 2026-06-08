"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import IntroAnimation from "@/components/IntroAnimation";
import Dashboard from "@/components/Dashboard";

export default function Home() {
  const [introDone, setIntroDone] = useState(false);

  return (
    <>
      <AnimatePresence>
        {!introDone && <IntroAnimation key="intro" onComplete={() => setIntroDone(true)} />}
      </AnimatePresence>

      {/* The dashboard mounts immediately (so data is already loading during the
          intro) and fades in as the intro lifts away. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: introDone ? 1 : 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <Dashboard />
      </motion.div>
    </>
  );
}
