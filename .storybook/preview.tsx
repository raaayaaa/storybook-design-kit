import type { Decorator, Preview } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import '../src/tokens.css';
import '../src/styles/dark.css';
import '../src/global.css';

// Screens use the app's router: a story starts on its own route (parameters.route).
const withRouter: Decorator = (Story, { parameters }) => (
  <MemoryRouter initialEntries={[parameters.route ?? '/']}>
    <Story />
  </MemoryRouter>
);

const preview: Preview = {
  tags: ['autodocs'],
  // Pawprint is a phone app: every screen and map starts at phone size, as an app
  initialGlobals: { screenSize: 'phone', screenPlatform: 'native' },
  decorators: [withRouter],
  parameters: { layout: 'centered' }
};

export default preview;
