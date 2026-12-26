# 全马立体地图

先看全国，点一个州属就只看那个州，再放大看楼、路、火车、河流和步道。11 个州的资料在 `public/d/`。

纯静态网页（约 930 MB，约 1,600 个文件），没有后端、没有构建步骤，也不需要密钥。要上线的只有 `public/`，做法见 [DEPLOY.md](DEPLOY.md)。

## 在自己电脑上看

```sh
npx wrangler pages dev
```

或者 `python3 -m http.server 8000 -d public`。不能直接双击 html 打开，地图要读旁边的资料文件。

## 资料的日期

上线后资料不会自己更新：

- 道路、建筑：Overture Maps 2026-12-16 版
- 巴士和火车班次：2026 年 12 月的时间表

每次改 `public/d/` 都会让 Git 历史变大，攒在一起再改。

## 授权

资料来自别人，公开时必须保留网页里的「数据来源」文字。详细见 [DATA-LICENSES.md](DATA-LICENSES.md)。
