import { initData } from "./data.js";
import { initTitle } from "./title.js";

let data = null;

function notifyBusy() {
  if (data) {
    data.syncBusy();
  }
}

const title = initTitle({ onBusyChange: notifyBusy });

data = initData({
  isBusy: () => title.isBusy(),
  setLocked: (value) => title.setLocked(value),
  notifyBusy,
});
