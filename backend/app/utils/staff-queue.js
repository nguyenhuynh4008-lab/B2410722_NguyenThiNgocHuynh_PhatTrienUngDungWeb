// Xếp các thao tác ghi tài khoản theo thứ tự trong backend này.
let lastTask = Promise.resolve();

function runStaffTask(task) {
    const currentTask = lastTask.then(task);

    // Một thao tác lỗi không chặn các thao tác tiếp theo.
    lastTask = currentTask.catch(() => {});

    return currentTask;
}

module.exports = runStaffTask;
