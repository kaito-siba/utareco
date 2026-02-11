import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

describe('expo-router tabs', () => {
  test('root redirects to /record', () => {
    renderRouter('./app', { initialUrl: '/' });

    expect(screen.getByText('録音候補')).toBeTruthy();
  });

  test('record tab shows suggestion and link UI after stop', () => {
    renderRouter('./app', { initialUrl: '/record' });

    fireEvent.press(screen.getByText('録音を開始'));
    fireEvent.press(screen.getByText('録音を停止'));

    expect(screen.getByText('録音候補')).toBeTruthy();
    expect(screen.getAllByText('この曲でリンク確定').length).toBeGreaterThan(0);
  });

  test('library tab shows song creation form', () => {
    renderRouter('./app', { initialUrl: '/library' });

    expect(screen.getByPlaceholderText('曲名')).toBeTruthy();
    expect(screen.getByText('楽曲を作成')).toBeTruthy();
  });

  test('player tab shows minimum player controls', () => {
    renderRouter('./app', { initialUrl: '/player' });

    expect(screen.getByText('再生 / 停止')).toBeTruthy();
    expect(screen.getByText(/シャッフル:/)).toBeTruthy();
    expect(screen.getByText(/リピート:/)).toBeTruthy();
  });
});
