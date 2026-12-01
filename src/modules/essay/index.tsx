import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './essay.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function EssayIsland() {
  return <LegacyIslandHost id="essay" html={templateHtml} mount={mount} />;
}
