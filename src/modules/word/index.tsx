import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './word.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function WordIsland() {
  return <LegacyIslandHost id="word" html={templateHtml} mount={mount} />;
}
