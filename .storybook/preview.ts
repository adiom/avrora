import type { Preview } from '@storybook/react';
import '../app/globals.css'; // или путь к твоим глобальным стилям


const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
  },
};

export default preview;