import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './letters.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function LettersIsland() {
  return <LegacyIslandHost id="letters" html={templateHtml} mount={mount} />;
}
