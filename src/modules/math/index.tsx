import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './math.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function MathIsland() {
  return <LegacyIslandHost id="math" html={templateHtml} mount={mount} />;
}
