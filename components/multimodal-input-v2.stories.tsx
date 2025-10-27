import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { MultimodalInputV2 } from './multimodal-input-v2';

const meta = {
  component: MultimodalInputV2,
} satisfies Meta<typeof MultimodalInputV2>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};