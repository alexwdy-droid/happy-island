import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import './pinyin.css';
import { templateHtml } from './template';
import { mount } from './controller';

export default function PinyinIsland() {
  return <LegacyIslandHost id="pinyin" html={templateHtml} mount={mount} />;
}
