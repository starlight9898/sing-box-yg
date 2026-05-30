require('dotenv').config();
const express = require("express");
const { spawn, exec } = require("child_process");
const fs = require("fs");
const path = require("path");
const app = express();
app.use(express.json());
const commandToRun = "cd ~ && bash serv00keep.sh";
function runCustomCommand() {
    exec(commandToRun, (err, stdout, stderr) => {
        if (err) console.error("执行错误:", err);
        else console.log("执行成功:", stdout);
    });
}

function getUUID() {
    try {
        const USERNAME = (process.env.USER || "").toLowerCase();
        const uuidPath = path.join(
            process.env.HOME || "",
            "domains",
            USERNAME + ".serv00.net",
            "logs",
            "UUID.txt"
        );
        return fs.readFileSync(uuidPath, "utf-8").trim();
    } catch {
        return null;
    }
}

function authMiddleware(req, res, next) {
    const uuid = getUUID();
    if (!uuid) {
        return res.status(503).send("服务未初始化，UUID未找到");
    }
    const token = req.query.token || req.headers["x-auth-token"];
    if (token !== uuid) {
        return res.status(403).send("未授权访问，请提供正确的token参数");
    }
    next();
}

app.get("/up", (req, res) => {
    runCustomCommand();
    res.type("html").send("<pre>Serv00-name服务器网页保活启动：Serv00-name！UP！UP！UP！</pre>");
});
app.get("/re", authMiddleware, (req, res) => {
    const additionalCommands = `
        USERNAME=$(whoami | tr '[:upper:]' '[:lower:]')
        FULL_PATH="/home/\${USERNAME}/domains/\${USERNAME}.serv00.net/logs"
        cd "\$FULL_PATH"
        pkill -f 'run -c con' || echo "无进程可终止，准备执行重启……"
        sbb="\$(cat sb.txt 2>/dev/null)"
        nohup ./"\$sbb" run -c config.json >/dev/null 2>&1 &
        sleep 2
        (cd ~ && bash serv00keep.sh >/dev/null 2>&1) &  
        echo '主程序重启成功，请检测三个主节点是否可用，如不可用，可再次刷新重启网页或者重置端口'
    `;
    exec(additionalCommands, (err, stdout, stderr) => {
        console.log('stdout:', stdout);
        console.error('stderr:', stderr);
        if (err) {
            return res.status(500).send("执行出错，请稍后重试");
        }
        res.type('text').send(stdout);
    });
}); 

const changeportCommands = "cd ~ && bash webport.sh"; 
app.get("/rp", authMiddleware, (req, res) => {
    exec(changeportCommands, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
        console.log('stdout:', stdout);
        console.error('stderr:', stderr);
        if (err) {
            console.error('Execution error:', err);
        }
    });
    res.type("html").send("<pre>重置三个节点端口完成！请立即关闭本网页并稍等20秒，将主页后缀改为  /list/你的uuid  可查看更新端口后的节点及订阅信息</pre>");
});
app.get("/list/:uuid", (req, res) => {
    const uuid = getUUID();
    if (!uuid || req.params.uuid !== uuid) {
        return res.status(403).send("未授权访问");
    }
    const listCommands = `
        USERNAME=$(whoami | tr '[:upper:]' '[:lower:]')
        USERNAME1=$(whoami)
        FULL_PATH="/home/\${USERNAME1}/domains/\${USERNAME}.serv00.net/logs/list.txt"
        cat "\$FULL_PATH"
    `;
    exec(listCommands, (err, stdout, stderr) => {
        if (err) {
            console.error(`路径验证失败: ${stderr}`);
            return res.status(404).send("未找到节点信息");
        }
        res.type('text').send(stdout);
    });
});

app.get("/jc", authMiddleware, (req, res) => {
    const ps = spawn("ps", ["aux"]);
    res.type("text");
    ps.stdout.on("data", (data) => res.write(data));
    ps.stderr.on("data", (data) => res.write(`Error: ${data}`));
    ps.on("close", (code) => {
        if (code !== 0) {
            res.status(500).send(`ps aux 进程退出，错误码: ${code}`);
        } else {
            res.end();
        }
    });
});

app.use((req, res) => {
    res.status(404).send('请在浏览器地址后面加路径功能：/up是保活，/re?token=你的uuid是重启，/rp?token=你的uuid是重置节点端口，/jc?token=你的uuid是查看当前系统进程，/list/你的uuid 是节点及订阅信息');
});
setInterval(runCustomCommand, (2 * 60 + 15) * 60 * 1000);
app.listen(3000, () => {
    console.log("服务器运行在端口 3000");
    runCustomCommand();
});
