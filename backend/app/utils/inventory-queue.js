// khởi tạo hàng đợi.
let lastTask = Promise.resolve();

// Cho các thao tác thay đổi số lượng chạy lần lượt.
function runInventoryTask(task) {
    // Chờ thao tác trước đó trong hàng đợi hoàn thành, sau đó mới thực hiện thao tác task.
    const currentTask = lastTask.then(task);

    // Nếu thao tác hiện tại bị lỗi thì bắt lỗi và không để lỗi đó làm hỏng Promise dùng để nối tiếp hàng đợi.
    lastTask = currentTask.catch(() => {});

    // Trả kết quả hoặc lỗi cho nơi gọi.
    return currentTask;
}

module.exports = runInventoryTask;
