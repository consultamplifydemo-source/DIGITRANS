// Drop 23.10: name the browser tab and give it an icon (a teal square), as DigiTrans would on a new installation.
module.exports = {
  title: 'The browser tab names this system',
  story: 'DigiTrans names the tab of this system Test copy and gives it a small teal icon, so it is not mistaken for the demo.',
  steps: [
    { id: 'name', as: 'dt', do: 'company.tab', with: { title: 'Test copy' }, label: 'Name the browser tab Test copy' },
    { id: 'icon', as: 'dt', do: 'company.tab', with: { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAjElEQVR4nO3aMQ0AIBTEUBwgjwX/NkDGG34v6d50vrVaa6211qZu3/MmUwAtoCmAFtAUQAtoCqAFNAXQApoCaAFNAbSApgBaQFMALaApgBbQFEALaAqgBTQF0AKaAmgBTQG0gKYAWkBTAC2gKYAW0BRAC2gKoAU0BdACmgJoAU0BtIBGv/Vba6215vYBUoec7RNnUGYAAAAASUVORK5CYII=' }, keep: { icon: 'tab.icon' }, label: 'Upload a teal square as the tab icon' }
  ]
};
