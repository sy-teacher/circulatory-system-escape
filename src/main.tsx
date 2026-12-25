import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 공통 스타일을 가장 먼저 불러온다. 각 화면의 CSS가 뒤에 와야 버튼·패널의 기본 모양을 덮어쓸 수 있다.
import './styles/base.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
