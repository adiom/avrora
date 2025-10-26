import { motion } from 'framer-motion';

export const Greeting = () => {
  return (
    <div
      key="overview"
      className="max-w-4xl mx-auto md:mt-24 px-8 size-full flex flex-col justify-center text-center"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ delay: 0.3, duration: 0.8, ease: 'easeOut' }}
        className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 bg-clip-text text-transparent mb-4"
      >
        Ask Avrora!
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ delay: 0.6, duration: 0.8, ease: 'easeOut' }}
        className="text-xl md:text-2xl text-muted-foreground/80 leading-relaxed"
      >
        C 2005 года, canfly уже 20 лет это
        <br /> культура твоего сознания
      </motion.div>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={{ delay: 0.9, duration: 0.6, ease: 'easeOut' }}
        className="mt-8 flex justify-center"
      >
        <div className="w-16 h-1 bg-gradient-to-r from-orange-300 via-pink-300 to-violet-300 rounded-full"></div>
      </motion.div>
    </div>
  );
};
